export type TripType = "O" | "R" | "M";
export type CabinCode = "Y" | "W" | "M" | "C" | "F";

export interface AgencyConfig {
  authBaseUrl: string;
  restBaseUrl: string;
  wsUrl: string;
  clientId: string;
  username: string;
  password: string;
  agencyCode: string;
  currency: string;
  supplierCode: number;
  credentialId: number;
  officeId: number;
  target: "Test" | "Production";
}

export interface AuthTokens {
  idToken: string;
  accessToken: string;
  expiresIn: number;
  obtainedAt: number;
}

export interface OndSearchLeg {
  departureDate: string; // DD-MM-YYYY
  originLocation: string;
  destinationLocation: string;
}

export interface PaxQuantity {
  adt: number;
  chd: number;
  inf: number;
}

export interface SearchCriteriaState {
  tripType: TripType;
  command: "FlightSearchRQ" | "CalendarSearchRQ";
  ondPairs: OndSearchLeg[];
  paxQuantity: PaxQuantity;
  cabin: CabinCode;
  nonStop: boolean;
  maxStopQuantity: "Direct" | "All";
  preferredAirline: string;
  resultsCount: string;
}

export interface FlightSegmentInfo {
  ondID: number;
  segID: number;
  depDate: string;
  depTime: string;
  arrDate: string;
  arrTime: string;
  depAirport: string;
  depTerminal?: string;
  arrAirport: string;
  arrTerminal?: string;
  mktgAirline: string;
  operAirline: string;
  issuingAirline: string;
  flightNo: string;
  eqpType?: string;
  rbd: string;
  cabin: string;
  duration?: string;
  stops?: number;
  seatsAvlbl?: string;
  fareBasis?: string;
  baggageAllowance?: Array<{
    type?: string;
    paxType?: string;
    value?: string;
    unit?: string;
    description?: string;
  }>;
}

export interface BrandOption {
  brandId: string;
  ondID: number;
  brandName: string;
  baseFare: string;
  tax: string;
  total: string;
  currency: string;
  inclusions?: Record<string, string>;
  fareBreakup?: Array<{
    paxType: string;
    baseFare: string;
    tax: string;
    total: string;
  }>;
  extraVariables?: Array<{
    segID: string;
    rbd: string;
    cabin: string;
  }>;
  supplierSpecific?: Record<string, unknown>;
}

export interface NormalizedFlightOffer {
  id: string;
  recid: string;
  supplierCode: number;
  agencyCode: string;
  currency: string;
  selectCredential?: { id: number; officeIdList?: Array<{ id: number }> };
  searchKey?: string;
  hubUuid?: string;
  issuingAirline: string;
  baseFare: string;
  tax: string;
  total: number;
  refundable: boolean;
  instantTicketing: boolean;
  bookOnHold: boolean;
  fareRuleOffered?: boolean;
  brandedFareSupported: boolean;
  brandedFareSeparate: boolean;
  combinedBrandFare: boolean;
  requiresLowFareSearchApi?: boolean;
  dealCode?: Array<{ qualifier: string; identity: string[] }>;
  ondPairs: Array<{
    ondID: number;
    duration: string;
    issuingAirline: string;
    segments: FlightSegmentInfo[];
  }>;
  brands: BrandOption[];
  combinationMatrix?: Record<string, unknown>;
  contentSupplierSpecific: Record<string, unknown>;
  flightSupplierSpecific: Record<string, unknown>;
  rawOffer: Record<string, unknown>;
}

export interface TravelerFormItem {
  code: string; // AD1, AD2, CH1, IN1
  paxType: "ADT" | "CHD" | "INF";
  gender: "Male" | "Female";
  salutation: "Mr" | "Mrs" | "Ms" | "Miss" | "Mstr";
  givenName: string;
  surName: string;
  birthDate: string; // DD-MM-YYYY
  docType: "1" | "4";
  documentNumber: string;
  docIssueCountry: string;
  expiryDate: string; // DD-MM-YYYY
  nationality: string;
  leadPax: boolean;
  email: string;
  phone: string;
  countryCode: string;
  telephoneCode: string;
}

export interface SelectedSeatItem {
  ondID: number;
  segID: number;
  from: string;
  to: string;
  paxCode: string;
  seatDesignator: string;
  charge: number;
  currency: string;
  sealed: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface SelectedMealItem {
  ondID: number;
  segID: number;
  from: string;
  to: string;
  paxCode: string;
  code: string;
  name: string;
  description: string;
  charge: number;
  currency: string;
  sealed: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface SelectedBaggageItem {
  ondID: number;
  segID: number;
  from: string;
  to: string;
  paxCode: string;
  code: string;
  description: string;
  value: number;
  unit: string;
  charge: number;
  currency: string;
  sealed: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface ApiLogEntry {
  id: string;
  timestamp: string;
  stepName: string;
  protocol: "REST" | "WS";
  endpoint: string;
  status: number | string;
  durationMs: number;
  requestPayload: unknown;
  responsePayload: unknown;
}

export interface ValidateFareFlags {
  bookOnHold?: boolean;
  instantTicketing?: boolean;
  apisMandatory?: boolean;
  mandatoryDobAdt?: boolean;
  mandatoryDobChd?: boolean;
  fareRuleOffered?: boolean;
  addAncillaryBaggage?: boolean;
  addAncillaryMeal?: boolean;
  addAncillarySeat?: boolean;
  mandatoryAncillaryBaggage?: boolean;
  mandatoryAncillaryMeal?: boolean;
  mandatoryAncillarySeat?: boolean;
  ancillaryTravelerInfoRequired?: boolean;
  dealCode?: Array<{ qualifier: string; identity: string[] }>;
}

export interface BaggageCatalogOption {
  code?: string;
  description?: string;
  charge?: number;
  currency?: string;
  value?: number;
  unit?: string;
  sealed?: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface BaggageCatalogGroup {
  ondID?: number;
  segInfo?: Array<{ segID?: number }>;
  baggage?: BaggageCatalogOption[];
}

export interface BaggageCatalogResponse {
  response?: {
    content?: {
      flightBaggageResponse?: {
        onDBaggageDetailsResponse?: BaggageCatalogGroup[];
      };
    };
  };
}

export interface MealCatalogOption {
  code?: string;
  name?: string;
  description?: string;
  charge?: number;
  currency?: string;
  sealed?: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface MealCatalogGroup {
  ondID?: number;
  segInfo?: { segID?: number };
  meal?: MealCatalogOption[];
}

export interface MealCatalogResponse {
  response?: {
    content?: {
      flightMealResponse?: {
        mealDetailsResponse?: MealCatalogGroup[];
      };
    };
  };
}

export interface SeatTravelerPricing {
  paxCode?: string;
  status?: string;
  charge?: number;
  currency?: string;
  sealed?: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface SeatUnitOption {
  seat: string;
  characteristicsCodes?: string[];
  travelerPricing?: SeatTravelerPricing[];
}

export interface SeatRowOption {
  rowNumber: number | string;
  seats?: SeatUnitOption[];
}

export interface SeatCatalogGroup {
  ondID?: number;
  segInfo?: { segID?: number };
  decks?: Array<{
    deckLevel?: string;
    cabins?: Array<{
      cabinClass?: string;
      rows?: SeatRowOption[];
    }>;
  }>;
}

export interface SeatMapCatalogResponse {
  response?: {
    content?: {
      flightSeatResponse?: {
        seatDetailsResponse?: SeatCatalogGroup[];
      };
    };
  };
}

export interface PnrETicketItem {
  itemRPH?: number;
  eTicketNumber?: string;
  status?: string;
}

export interface PnrTravelerItem {
  paxType?: string;
  salutation?: string;
  givenName?: string;
  surName?: string;
  birthDate?: string;
  nationality?: string;
  docType?: string;
  documentNumber?: string;
  docIssueCountry?: string;
  expiryDate?: string;
  leadPax?: boolean;
  eTickets?: PnrETicketItem[];
}

export interface PnrResponseData {
  response?: {
    content?: {
      command?: string;
      supplierSpecific?: Record<string, unknown>;
      warning?: {
        message?: string;
      };
      tripDetailRS?: {
        bookingRefId?: string;
        pnr?: string;
        success?: boolean;
        voidAllDocument?: boolean;
        voidByDocument?: boolean;
        issueTicket?: boolean;
        brandReprice?: boolean;
        repricePnr?: boolean;
        deleteFareOnReprice?: boolean;
        repriceShowMessage?: string;
        skipRepriceUserConfirm?: boolean;
        updatePassport?: boolean;
        postBookingSeatMap?: boolean;
        mandatoryPostBookingSeatMap?: boolean;
        postBookingBaggage?: boolean;
        postBookingMeal?: boolean;
        supplierRemarks?: string[];
        sealed?: string;
        tripDetailsUiData?: {
          response?: {
            comments?: string;
            bookingStatus?: string;
            bookingStatusName?: string;
            pnr?: string;
            tripType?: string;
            bookingDate?: string;
            paymentStatus?: boolean;
            fare?: {
              baseFare?: string;
              tax?: string;
              total?: string | number;
              currency?: string;
            };
            travelerInfo?: PnrTravelerItem[];
            adt?: number;
            chd?: number;
            inf?: number;
          };
        };
      };
    };
  };
}