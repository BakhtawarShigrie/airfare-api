import {
  AgencyConfig,
  BrandOption,
  NormalizedFlightOffer,
  SearchCriteriaState,
  SelectedBaggageItem,
  SelectedMealItem,
  SelectedSeatItem,
  TravelerFormItem,
} from "@/types/airfare";

function buildCredentialBlock(
  config: AgencyConfig,
  offer?: NormalizedFlightOffer | null
) {
  if (offer?.selectCredential?.id) {
    return offer.selectCredential;
  }
  return config.officeId > 0
    ? { id: config.credentialId, officeIdList: [{ id: config.officeId }] }
    : { id: config.credentialId };
}

function buildSegmentGroupForRequest(
  offer: NormalizedFlightOffer,
  selectedBrandsByOnd: Record<number, BrandOption>,
  includeCabin = false
) {
  const list: Array<Record<string, unknown>> = [];
  offer.ondPairs.forEach((ond) => {
    const chosenBrand = selectedBrandsByOnd[ond.ondID];
    ond.segments.forEach((seg) => {
      const extraVar = chosenBrand?.extraVariables?.find(
        (ev) => String(ev.segID) === String(seg.segID)
      );
      const flifo: Record<string, unknown> = {
        dateTime: {
          depDate: seg.depDate,
          depTime: seg.depTime,
          arrDate: seg.arrDate,
          arrTime: seg.arrTime,
        },
        location: {
          depAirport: seg.depAirport,
          arrAirport: seg.arrAirport,
        },
        mktgAirline: seg.mktgAirline,
        operAirline: seg.operAirline,
        issuingAirline: seg.issuingAirline || ond.issuingAirline,
        flightNo: seg.flightNo,
        rbd: extraVar?.rbd || seg.rbd || "Y",
        flightTypeDetails: {
          ondID: ond.ondID,
          segID: seg.segID,
        },
      };
      if (includeCabin) {
        flifo.cabin = extraVar?.cabin || seg.cabin || "Y";
      }
      const item: Record<string, unknown> = { flifo };
      if (chosenBrand?.brandId) {
        item.brandId = chosenBrand.brandId;
      }
      list.push(item);
    });
  });
  return list;
}

export function buildAuthPayload(config: AgencyConfig) {
  return {
    clientId: config.clientId,
    authFlow: "USER_PASSWORD_AUTH",
    authParameters: {
      USERNAME: config.username,
      PASSWORD: config.password,
    },
  };
}

export function buildRefreshTokenPayload(config: AgencyConfig, accessToken: string) {
  return {
    accessToken,
    clientId: config.clientId,
  };
}

export function buildSearchPayload(
  config: AgencyConfig,
  criteria: SearchCriteriaState,
  idToken: string
) {
  const totalPax =
    criteria.paxQuantity.adt + criteria.paxQuantity.chd + criteria.paxQuantity.inf;
  const preferredList = criteria.preferredAirline
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  // When supplierCode === 0 ("All Active Suppliers"), omit supplierCodes so hub fans out to all configured suppliers
  const supplierBlock =
    Number(config.supplierCode) > 0
      ? { supplierCodes: [Number(config.supplierCode)] }
      : {};

  return {
    request: {
      service: "FlightRQ",
      token: idToken || "{{IdToken}}",
      node: {
        currency: config.currency,
        agencyCode: config.agencyCode,
      },
      ...supplierBlock,
      content: {
        command: criteria.command,
        criteria: {
          criteriaType: "Air",
          commonRequestSearch: {
            numberOfUnits: totalPax,
            typeOfUnit: "PX",
            resultsCount: criteria.resultsCount || "50",
          },
          ondPairs: criteria.ondPairs,
          preferredAirline: preferredList,
          nonStop: criteria.nonStop,
          cabin: criteria.cabin,
          maxStopQuantity: criteria.nonStop ? "Direct" : criteria.maxStopQuantity,
          tripType: criteria.tripType,
          target: config.target,
          paxQuantity: criteria.paxQuantity,
        },
      },
    },
  };
}

export function buildGetBrandsPayload(
  config: AgencyConfig,
  offer: NormalizedFlightOffer,
  pax: { adt: number; chd: number; inf: number },
  tripType: string,
  brandReprice = false,
  overrideSupplierSpecific?: Record<string, unknown>
) {
  const firstOnd = offer.ondPairs[0];
  const lastOnd = offer.ondPairs[offer.ondPairs.length - 1];
  const from = firstOnd?.segments[0]?.depAirport || "";
  const to =
    lastOnd?.segments[lastOnd.segments.length - 1]?.arrAirport || "";

  const baseSup = overrideSupplierSpecific || {
    ...offer.contentSupplierSpecific,
    ...offer.flightSupplierSpecific,
  };

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [offer.supplierCode || config.supplierCode],
      node: {
        agencyCode: offer.agencyCode || config.agencyCode,
      },
      ...(offer.searchKey ? { searchKey: offer.searchKey } : {}),
      content: {
        command: "FlightBrandRQ",
        brandRequest: {
          adt: pax.adt,
          chd: pax.chd,
          inf: pax.inf,
          segmentGroup: buildSegmentGroupForRequest(offer, {}, false),
          tripType,
          from,
          to,
          ...(brandReprice ? { brandReprice: true } : {}),
        },
        supplierSpecific: baseSup,
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildValidateFarePayload(
  config: AgencyConfig,
  offer: NormalizedFlightOffer,
  pax: { adt: number; chd: number; inf: number },
  tripType: string,
  selectedBrandsByOnd: Record<number, BrandOption>,
  brandsContentSupplierSpecific?: Record<string, unknown>,
  computedTotalAmount?: number
) {
  const firstOnd = offer.ondPairs[0];
  const lastOnd = offer.ondPairs[offer.ondPairs.length - 1];
  const from = firstOnd?.segments[0]?.depAirport || "";
  const to =
    lastOnd?.segments[lastOnd.segments.length - 1]?.arrAirport || "";

  const baseSup = {
    ...offer.contentSupplierSpecific,
    ...offer.flightSupplierSpecific,
    ...(brandsContentSupplierSpecific || {}),
  };

  // Swagger v2.0.2: supplierSpecific in /api/air/validate MUST be an array of objects
  const selectedBrandValues = Object.values(selectedBrandsByOnd);
  const supplierSpecificArray =
    selectedBrandValues.length > 0
      ? selectedBrandValues.map((b) => ({
          ...baseSup,
          ...(b.supplierSpecific || {}),
        }))
      : [baseSup];

  const totalAmount =
    computedTotalAmount !== undefined ? computedTotalAmount : offer.total;

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [offer.supplierCode || config.supplierCode],
      node: {
        agencyCode: offer.agencyCode || config.agencyCode,
      },
      ...(offer.searchKey ? { searchKey: offer.searchKey } : {}),
      content: {
        command: "FlightValidateRQ",
        validateFareRequest: {
          target: config.target,
          adt: pax.adt,
          chd: pax.chd,
          inf: pax.inf,
          segmentGroup: buildSegmentGroupForRequest(
            offer,
            selectedBrandsByOnd,
            false
          ),
          tripType,
          from,
          to,
          totalAmount,
          ...(offer.dealCode ? { dealCode: offer.dealCode } : {}),
        },
        supplierSpecific: supplierSpecificArray,
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildFareRulePayload(
  config: AgencyConfig,
  offer: NormalizedFlightOffer,
  pax: { adt: number; chd: number; inf: number },
  tripType: string,
  selectedBrandsByOnd: Record<number, BrandOption>,
  latestSupplierSpecific?: Record<string, unknown>
) {
  const firstOnd = offer.ondPairs[0];
  const lastOnd = offer.ondPairs[offer.ondPairs.length - 1];
  const from = firstOnd?.segments[0]?.depAirport || "";
  const to =
    lastOnd?.segments[lastOnd.segments.length - 1]?.arrAirport || "";

  const supObj = latestSupplierSpecific || {
    ...offer.contentSupplierSpecific,
    ...offer.flightSupplierSpecific,
  };

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [offer.supplierCode || config.supplierCode],
      node: {
        agencyCode: offer.agencyCode || config.agencyCode,
      },
      content: {
        command: "FlightFareruleRQ",
        fareRuleRequest: {
          target: config.target,
          adt: pax.adt,
          chd: pax.chd,
          inf: pax.inf,
          segmentGroup: buildSegmentGroupForRequest(
            offer,
            selectedBrandsByOnd,
            false
          ),
          tripType,
          from,
          to,
        },
        supplierSpecific: [supObj],
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildAncillaryCatalogPayload(
  type: "baggage" | "meal" | "seat",
  mode: "pre" | "post",
  config: AgencyConfig,
  offer: NormalizedFlightOffer,
  pax: { adt: number; chd: number; inf: number },
  selectedBrandsByOnd: Record<number, BrandOption>,
  latestSupplierSpecific: Record<string, unknown>,
  travelers?: TravelerFormItem[],
  includeTravelerInfo?: boolean,
  bookingRefId?: string
) {
  const commandMap = {
    baggage: mode === "post" ? "FlightBaggagePostBookRQ" : "FlightBaggageAncillaryRQ",
    meal: "FlightMealAncillaryRQ",
    seat: mode === "post" ? "FlightSeatPostBookRQ" : "FlightSeatAncillaryRQ",
  };

  const innerKeyMap = {
    baggage: "flightBaggageRequest",
    meal: "flightMealRequest",
    seat: "flightSeatRequest",
  };

  const formattedTravelers =
    includeTravelerInfo && travelers
      ? travelers.map((t) => ({
          code: t.code,
          paxType: t.paxType,
          gender: t.gender,
          salutation: t.salutation,
          givenName: t.givenName,
          surName: t.surName,
          birthDate: t.birthDate,
          docType: t.docType,
          documentNumber: t.documentNumber,
          docIssueCountry: t.docIssueCountry,
          expiryDate: t.expiryDate,
          nationality: t.nationality,
          leadPax: t.leadPax,
        }))
      : undefined;

  const innerPayload: Record<string, unknown> = {
    ...(mode === "post" && bookingRefId ? { bookingRefId } : {}),
    ...(type !== "meal" ? { adt: pax.adt, chd: pax.chd, inf: pax.inf } : {}),
    ...(formattedTravelers ? { travelerInfo: formattedTravelers } : {}),
    segmentGroup: buildSegmentGroupForRequest(offer, selectedBrandsByOnd, true),
  };

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [offer.supplierCode || config.supplierCode],
      node: {
        agencyCode: offer.agencyCode || config.agencyCode,
      },
      content: {
        command: commandMap[type],
        [innerKeyMap[type]]: innerPayload,
        supplierSpecific: latestSupplierSpecific,
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildValidateAncillaryPayload(
  config: AgencyConfig,
  offer: NormalizedFlightOffer,
  pax: { adt: number; chd: number; inf: number },
  tripType: string,
  selectedBrandsByOnd: Record<number, BrandOption>,
  latestSupplierSpecific: Record<string, unknown>,
  travelers: TravelerFormItem[],
  seats: SelectedSeatItem[],
  meals: SelectedMealItem[],
  baggage: SelectedBaggageItem[]
) {
  // Group baggage by ondID + segID
  const bagGroups = new Map<string, SelectedBaggageItem[]>();
  baggage.forEach((b) => {
    const key = `${b.ondID}-${b.segID}`;
    bagGroups.set(key, [...(bagGroups.get(key) || []), b]);
  });

  const baggageRequest = Array.from(bagGroups.entries()).map(([key, items]) => {
    const [ondID, segID] = key.split("-").map(Number);
    const byPax = new Map<string, SelectedBaggageItem[]>();
    items.forEach((it) => byPax.set(it.paxCode, [...(byPax.get(it.paxCode) || []), it]));
    return {
      ondID,
      segID,
      baggageData: Array.from(byPax.entries()).map(([paxCode, pItems]) => ({
        paxCode,
        selectedBaggage: pItems.map((x) => ({
          code: x.code,
          description: x.description,
          charge: x.charge,
          currency: x.currency,
          value: x.value,
          unit: x.unit,
          sealed: x.sealed,
          ...(x.supplerSpecific ? { supplerSpecific: x.supplerSpecific } : {}),
        })),
      })),
    };
  });

  // Group meals by ondID + segID
  const mealGroups = new Map<string, SelectedMealItem[]>();
  meals.forEach((m) => {
    const key = `${m.ondID}-${m.segID}`;
    mealGroups.set(key, [...(mealGroups.get(key) || []), m]);
  });

  const mealRequest = Array.from(mealGroups.entries()).map(([key, items]) => {
    const [ondID, segID] = key.split("-").map(Number);
    const byPax = new Map<string, SelectedMealItem[]>();
    items.forEach((it) => byPax.set(it.paxCode, [...(byPax.get(it.paxCode) || []), it]));
    return {
      ondID,
      segID,
      mealData: Array.from(byPax.entries()).map(([paxCode, pItems]) => ({
        paxCode,
        selectedMeals: pItems.map((x) => ({
          quantity: 1,
          code: x.code,
          name: x.name,
          description: x.description,
          charge: x.charge,
          currency: x.currency,
          sealed: x.sealed,
          ...(x.supplerSpecific ? { supplerSpecific: x.supplerSpecific } : {}),
        })),
      })),
    };
  });

  // Group seats by ondID + segID
  const seatGroups = new Map<string, SelectedSeatItem[]>();
  seats.forEach((s) => {
    const key = `${s.ondID}-${s.segID}`;
    seatGroups.set(key, [...(seatGroups.get(key) || []), s]);
  });

  const seatRequest = Array.from(seatGroups.entries()).map(([key, items]) => {
    const [ondID, segID] = key.split("-").map(Number);
    const byPax = new Map<string, SelectedSeatItem[]>();
    items.forEach((it) => byPax.set(it.paxCode, [...(byPax.get(it.paxCode) || []), it]));
    return {
      ondID: String(ondID),
      segID: String(segID),
      seatData: Array.from(byPax.entries()).map(([paxCode, pItems]) => ({
        paxCode,
        selectedSeat: pItems.map((x) => ({
          seatDesignator: x.seatDesignator,
          charge: String(x.charge),
          sealed: x.sealed,
          ...(x.supplerSpecific ? { supplerSpecific: x.supplerSpecific } : {}),
        })),
      })),
    };
  });

  const ancillaryDetails: Record<string, unknown> = {};
  if (baggageRequest.length > 0) ancillaryDetails.baggageRequests = { baggageRequest };
  if (mealRequest.length > 0) ancillaryDetails.mealRequests = { mealRequest };
  if (seatRequest.length > 0) ancillaryDetails.seatRequests = { seatRequest };

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [offer.supplierCode || config.supplierCode],
      node: {
        currency: offer.currency || config.currency,
        agencyCode: offer.agencyCode || config.agencyCode,
      },
      ...(offer.searchKey ? { searchKey: offer.searchKey } : {}),
      content: {
        command: "FlightValidateAncillaryRQ",
        supplierSpecific: latestSupplierSpecific,
        validateAncillaryRequest: {
          adt: pax.adt,
          chd: pax.chd,
          inf: pax.inf,
          travelerInfo: travelers.map((t) => ({
            code: t.code,
            paxType: t.paxType,
            gender: t.gender,
            salutation: t.salutation,
            givenName: t.givenName,
            surName: t.surName,
          })),
          segmentGroup: buildSegmentGroupForRequest(
            offer,
            selectedBrandsByOnd,
            false
          ),
          ancillaryDetails,
          tripType,
        },
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildCreatePnrPayload(params: {
  config: AgencyConfig;
  offer: NormalizedFlightOffer;
  pax: { adt: number; chd: number; inf: number };
  tripType: string;
  sealedToken: string;
  validatedFare: { baseFare: string; tax: string; total: number; currency: string };
  latestSupplierSpecific: Record<string, unknown>;
  travelers: TravelerFormItem[];
  seats: SelectedSeatItem[];
  meals: SelectedMealItem[];
  baggage: SelectedBaggageItem[];
  fareRules?: unknown[];
  instantIssue: boolean;
  dealCode?: Array<{ qualifier: string; identity: string[] }>;
}) {
  const {
    config,
    offer,
    pax,
    tripType,
    sealedToken,
    validatedFare,
    latestSupplierSpecific,
    travelers,
    seats,
    meals,
    baggage,
    fareRules,
    instantIssue,
    dealCode,
  } = params;

  const totalPax = pax.adt + pax.chd + pax.inf;

  const travelerInfo = travelers.map((t) => {
    // Build route-grouped extras for this traveler
    const routeKeys = new Set<string>();
    seats.filter((s) => s.paxCode === t.code).forEach((s) => routeKeys.add(`${s.from}|${s.to}`));
    meals.filter((m) => m.paxCode === t.code).forEach((m) => routeKeys.add(`${m.from}|${m.to}`));
    baggage.filter((b) => b.paxCode === t.code).forEach((b) => routeKeys.add(`${b.from}|${b.to}`));

    const extras = Array.from(routeKeys).map((rk) => {
      const [from, to] = rk.split("|");
      const paxSeats = seats
        .filter((s) => s.paxCode === t.code && s.from === from && s.to === to)
        .map((s) => ({
          seatDesignator: s.seatDesignator,
          charge: s.charge,
          currency: s.currency,
          sealed: s.sealed,
        }));
      const paxMeals = meals
        .filter((m) => m.paxCode === t.code && m.from === from && m.to === to)
        .map((m) => ({
          code: m.code,
          charge: m.charge,
          currency: m.currency,
          sealed: m.sealed,
        }));
      const paxBags = baggage
        .filter((b) => b.paxCode === t.code && b.from === from && b.to === to)
        .map((b) => ({
          code: b.code,
          charge: b.charge,
          currency: b.currency,
          sealed: b.sealed,
        }));

      return {
        from,
        to,
        ...(paxSeats.length > 0 ? { seat: paxSeats } : {}),
        ...(paxMeals.length > 0 ? { meal: paxMeals } : {}),
        ...(paxBags.length > 0 ? { baggage: paxBags } : {}),
      };
    });

    return {
      paxType: t.paxType,
      gender: t.gender,
      salutation: t.salutation,
      givenName: t.givenName,
      surName: t.surName,
      birthDate: t.birthDate,
      docType: t.docType,
      documentNumber: t.documentNumber,
      docID: t.documentNumber,
      docIssueCountry: t.docIssueCountry,
      expiryDate: t.expiryDate,
      nationality: t.nationality,
      leadPax: t.leadPax,
      contact: {
        emailList: [
          {
            emailId: t.email,
            emailType: { id: 1, name: "Personal" },
          },
        ],
        phoneList: [
          {
            number: t.phone,
            phoneType: { id: 1, name: "Mobile" },
            country: {
              code: t.countryCode || "PK",
              telephonecode: t.telephoneCode || "92",
            },
          },
        ],
      },
      ...(extras.length > 0 ? { extras } : {}),
    };
  });

  const ondPairs = offer.ondPairs.map((ond) => ({
    ondID: ond.ondID,
    duration: ond.duration || "0200",
    originCity: ond.segments[0]?.depAirport || "",
    destinationCity: ond.segments[ond.segments.length - 1]?.arrAirport || "",
    segments: ond.segments.map((seg) => ({
      segID: seg.segID,
      fareBasis: seg.fareBasis || "YOW",
      depDate: seg.depDate,
      depTime: seg.depTime,
      arrDate: seg.arrDate,
      arrTime: seg.arrTime,
      depAirport: seg.depAirport,
      arrAirport: seg.arrAirport,
      depTerminal: seg.depTerminal || "",
      arrTerminal: seg.arrTerminal || "",
      mktgAirline: seg.mktgAirline,
      operAirline: seg.operAirline,
      issuingAirline: seg.issuingAirline || ond.issuingAirline,
      flightNo: seg.flightNo,
      cabin: seg.cabin || "Y",
      duration: seg.duration || "0200",
      rbd: seg.rbd || "Y",
      eqpType: seg.eqpType || "320",
      stopQuantity: seg.stops || 0,
      ...(seg.baggageAllowance ? { baggageAllowance: seg.baggageAllowance } : {}),
    })),
  }));

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [offer.supplierCode || config.supplierCode],
      node: {
        agencyCode: offer.agencyCode || config.agencyCode,
      },
      content: {
        command: "FlightBookRQ",
        supplierSpecific: latestSupplierSpecific,
        bookFlightRQ: {
          sealed: sealedToken,
          adt: pax.adt,
          chd: pax.chd,
          inf: pax.inf,
          tripType,
          travelerInfo,
          ondPairs,
          fare: {
            paxCount: String(totalPax),
            baseFare: validatedFare.baseFare,
            tax: validatedFare.tax,
            total: validatedFare.total,
            currency: validatedFare.currency || offer.currency || config.currency,
          },
          ...(fareRules && fareRules.length > 0 ? { airFareRule: fareRules } : {}),
          ...(dealCode && dealCode.length > 0 ? { dealCode } : {}),
          paymentMode: 7,
          issue: instantIssue,
          paymentCard: null,
        },
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildRetrievePnrPayload(
  config: AgencyConfig,
  bookingRefId: string,
  supplierCode: number,
  latestSupplierSpecific: Record<string, unknown>,
  scheduleUpdateConfirm = false,
  sealedForSchedule?: string,
  offer?: NormalizedFlightOffer | null
) {
  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [supplierCode || config.supplierCode],
      node: {
        agencyCode: offer?.agencyCode || config.agencyCode,
      },
      content: {
        command: "FlightRetrieveBookingRQ",
        supplierSpecific: latestSupplierSpecific,
        tripDetailRQ: {
          bookingRefId,
          ...(scheduleUpdateConfirm
            ? { scheduleUpdateConfirm: true, sealed: sealedForSchedule }
            : {}),
        },
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildUpdatePassportPayload(
  config: AgencyConfig,
  bookingRefId: string,
  supplierCode: number,
  latestSupplierSpecific: Record<string, unknown>,
  travelers: TravelerFormItem[],
  offer?: NormalizedFlightOffer | null
) {
  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [supplierCode || config.supplierCode],
      node: {
        agencyCode: offer?.agencyCode || config.agencyCode,
      },
      content: {
        command: "FlightUpdatePassportRQ",
        supplierSpecific: latestSupplierSpecific,
        updatePnrRQ: {
          bookingRefId,
          travelerInfo: travelers.map((t) => ({
            paxType: t.paxType,
            gender: t.gender,
            salutation: t.salutation,
            givenName: t.givenName,
            surName: t.surName,
            birthDate: t.birthDate,
            docType: t.docType,
            docID: t.documentNumber,
            docIssueCountry: t.docIssueCountry,
            expiryDate: t.expiryDate,
            nationality: t.nationality,
          })),
        },
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildPostBookUpdateAncillaryPayload(
  config: AgencyConfig,
  bookingRefId: string,
  supplierCode: number,
  latestSupplierSpecific: Record<string, unknown>,
  travelers: TravelerFormItem[],
  postSeats: SelectedSeatItem[],
  postBags: SelectedBaggageItem[],
  offer?: NormalizedFlightOffer | null
) {
  const travelerInfo = travelers.map((t) => {
    const routeKeys = new Set<string>();
    postSeats.filter((s) => s.paxCode === t.code).forEach((s) => routeKeys.add(`${s.from}|${s.to}`));
    postBags.filter((b) => b.paxCode === t.code).forEach((b) => routeKeys.add(`${b.from}|${b.to}`));

    const extras = Array.from(routeKeys).map((rk) => {
      const [from, to] = rk.split("|");
      const seat = postSeats
        .filter((s) => s.paxCode === t.code && s.from === from && s.to === to)
        .map((s) => ({
          seatDesignator: s.seatDesignator,
          charge: s.charge,
          currency: s.currency,
          sealed: s.sealed,
        }));
      const baggage = postBags
        .filter((b) => b.paxCode === t.code && b.from === from && b.to === to)
        .map((b) => ({
          code: b.code,
          value: String(b.value),
          unit: b.unit,
          charge: b.charge,
          currency: b.currency,
          sealed: b.sealed,
          ...(b.supplerSpecific ? { supplerSpecific: b.supplerSpecific } : {}),
        }));

      return {
        from,
        to,
        ...(seat.length > 0 ? { seat } : {}),
        ...(baggage.length > 0 ? { baggage } : {}),
      };
    });

    return {
      paxType: t.paxType,
      givenName: t.givenName.toUpperCase(),
      surName: t.surName.toUpperCase(),
      extras,
    };
  });

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [supplierCode || config.supplierCode],
      node: {
        agencyCode: offer?.agencyCode || config.agencyCode,
      },
      content: {
        command: "FlightUpdateAncillaryRQ",
        supplierSpecific: latestSupplierSpecific,
        updatePnrRQ: {
          bookingRefId,
          travelerInfo,
        },
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildRepriceValidatePayload(
  config: AgencyConfig,
  bookingRefId: string,
  supplierCode: number,
  brandReprice: boolean,
  pax: { adt: number; chd: number; inf: number },
  tripType: string,
  offer: NormalizedFlightOffer,
  selectedBrandsByOnd: Record<number, BrandOption>,
  latestSupplierSpecific: Record<string, unknown>
) {
  const firstOnd = offer.ondPairs[0];
  const lastOnd = offer.ondPairs[offer.ondPairs.length - 1];
  const from = firstOnd?.segments[0]?.depAirport || "";
  const to =
    lastOnd?.segments[lastOnd.segments.length - 1]?.arrAirport || "";

  const brandList = Object.values(selectedBrandsByOnd);
  const supplierSpecificArray =
    brandReprice && brandList.length > 0
      ? brandList.map((b) => ({
          ...latestSupplierSpecific,
          ...(b.supplierSpecific || {}),
        }))
      : [latestSupplierSpecific];

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [supplierCode || config.supplierCode],
      node: {
        agencyCode: offer.agencyCode || config.agencyCode,
      },
      content: {
        command: "RepriceFlightValidateRQ",
        repriceFlightValidateRequest: {
          bookingRefId,
          brandReprice,
          adt: pax.adt,
          chd: pax.chd,
          inf: pax.inf,
          segmentGroup: buildSegmentGroupForRequest(
            offer,
            brandReprice ? selectedBrandsByOnd : {},
            false
          ),
          tripType,
          from,
          to,
        },
        supplierSpecific: supplierSpecificArray,
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildUpdateFarePayload(
  config: AgencyConfig,
  bookingRefId: string,
  supplierCode: number,
  brandReprice: boolean,
  sealedToken: string,
  latestSupplierSpecific: Record<string, unknown>,
  offer?: NormalizedFlightOffer | null
) {
  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [supplierCode || config.supplierCode],
      node: {
        agencyCode: offer?.agencyCode || config.agencyCode,
      },
      content: {
        command: "FlightUpdateFareRQ",
        updateFareRequest: {
          bookingRefId,
          brandReprice,
          sealed: sealedToken,
        },
        supplierSpecific: latestSupplierSpecific,
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildIssueTicketPayload(
  config: AgencyConfig,
  bookingRefId: string,
  supplierCode: number,
  latestSupplierSpecific: Record<string, unknown>,
  offer?: NormalizedFlightOffer | null
) {
  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [supplierCode || config.supplierCode],
      node: {
        agencyCode: offer?.agencyCode || config.agencyCode,
      },
      content: {
        command: "FlightIssueTicketRQ",
        issueTicketRQ: {
          bookingRefId,
          paymentMode: 7,
        },
        supplierSpecific: latestSupplierSpecific,
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildVoidTicketPayload(
  config: AgencyConfig,
  bookingRefId: string,
  documentNumbers: string[],
  supplierCode: number,
  latestSupplierSpecific: Record<string, unknown>,
  offer?: NormalizedFlightOffer | null
) {
  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [supplierCode || config.supplierCode],
      node: {
        agencyCode: offer?.agencyCode || config.agencyCode,
      },
      content: {
        command: "TicketCancelRQ",
        airVoidDocumentReq: {
          bookingRefId,
          voidDocumentInfo: documentNumbers.map((doc) => ({ documentNumber: doc })),
        },
        supplierSpecific: latestSupplierSpecific,
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}

export function buildCancelPnrPayload(
  config: AgencyConfig,
  bookingRefId: string,
  supplierCode: number,
  latestSupplierSpecific: Record<string, unknown>,
  offer?: NormalizedFlightOffer | null
) {
  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [supplierCode || config.supplierCode],
      node: {
        agencyCode: offer?.agencyCode || config.agencyCode,
      },
      content: {
        command: "FlightCancelPnrRQ",
        cancelPnrRQ: {
          bookingRefId,
        },
        supplierSpecific: latestSupplierSpecific,
      },
      selectCredential: buildCredentialBlock(config, offer),
    },
  };
}