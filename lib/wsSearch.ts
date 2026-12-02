import {
  AgencyConfig,
  BrandOption,
  NormalizedFlightOffer,
} from "@/types/airfare";

interface RawWsSegmentInfo {
  dateTime?: {
    depDate?: string;
    depTime?: string;
    arrDate?: string;
    arrTime?: string;
  };
  location?: {
    depAirport?: string;
    depTerminal?: string;
    arrAirport?: string;
    arrTerminal?: string;
  };
  companyId?: {
    mktgAirline?: string;
    operAirline?: string;
  };
  flightNo?: string | number;
  eqpType?: string;
  rbd?: string;
  cabin?: string;
  duration?: string;
  stops?: number;
  seatsAvlbl?: string;
  baggageAllowance?: Array<{
    type?: string;
    paxType?: string;
    value?: string;
    unit?: string;
    description?: string;
  }>;
}

interface RawWsFlightDetail {
  segID?: number;
  fInfo?: RawWsSegmentInfo;
  flifo?: RawWsSegmentInfo;
}

interface RawWsOndPair {
  ond?: {
    ondID?: number;
    duration?: string;
    issuingAirline?: string;
  };
  flightDetails?: RawWsFlightDetail[];
}

interface RawWsFlightIndex {
  reccount?: { recid?: string };
  resultCount?: { id?: string };
  fare?: {
    baseFare?: string | number;
    tax?: string | number;
    total?: string | number;
    currency?: string;
  };
  refundable?: boolean;
  instantTicketing?: boolean;
  bookOnHold?: boolean;
  fareRuleOffered?: boolean;
  brandedFareSupported?: boolean;
  brandedFareSeparate?: boolean;
  combinedBrandFare?: boolean;
  requiresLowFareSearchApi?: boolean;
  dealCode?: Array<{ qualifier: string; identity: string[] }>;
  ondPairs?: RawWsOndPair[];
  brands?: BrandOption[] | Record<string, BrandOption>;
  supplierSpecific?: Record<string, unknown>;
}

export interface RawWsSearchMessage {
  error?: { message?: string; code?: string };
  message?: string;
  requestDetails?: { count?: string; service?: string };
  response?: {
    supplierCode?: number | string;
    node?: {
      agencyCode?: string;
      currency?: string;
    };
    selectCredential?: { id: number; officeIdList?: Array<{ id: number }> };
    searchKey?: string;
    hubUuid?: string;
    error?: { message?: string; code?: string };
    content?: {
      currentPage?: string | number;
      totalPages?: string | number;
      supplierSpecific?: Record<string, unknown>;
      flightIndex?: RawWsFlightIndex[];
      searchResponse?: {
        flightIndex?: RawWsFlightIndex[];
        combinationMatrix?: Record<string, unknown>;
      };
    };
    searchResponse?: {
      flightIndex?: RawWsFlightIndex[];
      combinationMatrix?: Record<string, unknown>;
    };
  };
}

function findFlightIndexRecursively(
  node: unknown,
  depth = 0
): RawWsFlightIndex[] {
  if (!node || typeof node !== "object" || depth > 6) return [];
  const obj = node as Record<string, unknown>;
  if (Array.isArray(obj.flightIndex) && obj.flightIndex.length > 0) {
    return obj.flightIndex as RawWsFlightIndex[];
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") {
      const found = findFlightIndexRecursively(val, depth + 1);
      if (found.length > 0) return found;
    }
  }
  return [];
}

function findCombinationMatrixRecursively(
  node: unknown,
  depth = 0
): Record<string, unknown> | undefined {
  if (!node || typeof node !== "object" || depth > 6) return undefined;
  const obj = node as Record<string, unknown>;
  if (obj.combinationMatrix && typeof obj.combinationMatrix === "object") {
    return obj.combinationMatrix as Record<string, unknown>;
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") {
      const found = findCombinationMatrixRecursively(val, depth + 1);
      if (found) return found;
    }
  }
  return undefined;
}

export function normalizeFlightResults(
  rawMsg: RawWsSearchMessage,
  config: AgencyConfig
): NormalizedFlightOffer[] {
  const resp = rawMsg?.response;
  const content = resp?.content;
  const flightIndex = findFlightIndexRecursively(rawMsg);

  if (!Array.isArray(flightIndex) || flightIndex.length === 0) return [];

  const combinationMatrix = findCombinationMatrixRecursively(rawMsg);

  return flightIndex.map((fi, idx) => {
    const ondPairs = (fi.ondPairs || []).map((pair, pIdx) => ({
      ondID: pair?.ond?.ondID ?? pIdx,
      duration: pair?.ond?.duration || "",
      issuingAirline:
        pair?.ond?.issuingAirline ||
        pair?.flightDetails?.[0]?.fInfo?.companyId?.mktgAirline ||
        pair?.flightDetails?.[0]?.flifo?.companyId?.mktgAirline ||
        "",
      segments: (pair.flightDetails || []).map((fd, sIdx) => {
        const info: RawWsSegmentInfo = fd.fInfo || fd.flifo || {};
        return {
          ondID: pair?.ond?.ondID ?? pIdx,
          segID: fd.segID ?? sIdx,
          depDate: info.dateTime?.depDate || "",
          depTime: info.dateTime?.depTime || "",
          arrDate: info.dateTime?.arrDate || "",
          arrTime: info.dateTime?.arrTime || "",
          depAirport: info.location?.depAirport || "",
          depTerminal: info.location?.depTerminal || "",
          arrAirport: info.location?.arrAirport || "",
          arrTerminal: info.location?.arrTerminal || "",
          mktgAirline: info.companyId?.mktgAirline || "",
          operAirline: info.companyId?.operAirline || "",
          issuingAirline:
            pair?.ond?.issuingAirline || info.companyId?.mktgAirline || "",
          flightNo: String(info.flightNo || ""),
          eqpType: info.eqpType || "",
          rbd: info.rbd || "Y",
          cabin: info.cabin || "Y",
          duration: info.duration || "",
          stops: info.stops ?? 0,
          seatsAvlbl: info.seatsAvlbl,
          baggageAllowance: info.baggageAllowance,
        };
      }),
    }));

    const parsedBrands: BrandOption[] = Array.isArray(fi.brands)
      ? fi.brands
      : fi.brands && typeof fi.brands === "object"
      ? Object.values(fi.brands)
      : [];

    // Suppliers #21, #22, #33 omit top-level `fare` and embed pricing inside `brands[]`
    const leadBrand = parsedBrands[0];
    const resolvedBaseFare = String(
      fi.fare?.baseFare ?? leadBrand?.baseFare ?? "0"
    );
    const resolvedTax = String(fi.fare?.tax ?? leadBrand?.tax ?? "0");
    const resolvedTotal = Number(
      fi.fare?.total ?? leadBrand?.total ?? 0
    );
    const resolvedCurrency =
      fi.fare?.currency ||
      leadBrand?.currency ||
      resp?.node?.currency ||
      config.currency;

    return {
      id: `${resp?.supplierCode || config.supplierCode}-${
        fi.reccount?.recid || fi.resultCount?.id || idx
      }-${Math.random().toString(36).slice(2, 6)}`,
      recid: String(fi.reccount?.recid || fi.resultCount?.id || idx + 1),
      supplierCode: Number(resp?.supplierCode || config.supplierCode),
      agencyCode: resp?.node?.agencyCode || config.agencyCode,
      currency: resolvedCurrency,
      selectCredential: resp?.selectCredential,
      searchKey: resp?.searchKey,
      hubUuid: resp?.hubUuid,
      issuingAirline:
        ondPairs[0]?.issuingAirline ||
        ondPairs[0]?.segments[0]?.mktgAirline ||
        "",
      baseFare: resolvedBaseFare,
      tax: resolvedTax,
      total: resolvedTotal,
      refundable: Boolean(fi.refundable),
      instantTicketing: Boolean(fi.instantTicketing),
      bookOnHold: Boolean(fi.bookOnHold ?? true),
      fareRuleOffered: Boolean(fi.fareRuleOffered ?? true),
      brandedFareSupported: Boolean(fi.brandedFareSupported),
      brandedFareSeparate: Boolean(fi.brandedFareSeparate),
      combinedBrandFare: Boolean(fi.combinedBrandFare),
      requiresLowFareSearchApi: Boolean(fi.requiresLowFareSearchApi),
      dealCode: fi.dealCode,
      ondPairs,
      brands: parsedBrands,
      combinationMatrix,
      contentSupplierSpecific: content?.supplierSpecific || {},
      flightSupplierSpecific: fi.supplierSpecific || {},
      rawOffer: fi as unknown as Record<string, unknown>,
    };
  });
}