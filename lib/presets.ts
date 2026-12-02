import { AgencyConfig, OndSearchLeg, PaxQuantity, TripType } from "@/types/airfare";

export const DEFAULT_AGENCY_CONFIG: AgencyConfig = {
  authBaseUrl: "https://pp-auth-api.aiqs.link/auth/cognito",
  restBaseUrl: "https://pp-api.aiqs.link",
  wsUrl: "wss://pp-api.aiqs.link/message",
  clientId: "",
  username: "",
  password: "",
  agencyCode: "CLI_11300",
  currency: "PKR",
  supplierCode: 0, // 0 = All Active Suppliers (Multi-Airline Live)
  credentialId: 209,
  officeId: 94,
  target: "Test",
};

export const SUPPLIER_PRESETS = [
  { code: 0, label: "All Active Suppliers (Multi-Airline Live)", defaultCredId: 209, defaultOfficeId: 94 },
  { code: 2, label: "Supplier #2 (GDS / Sabre / Travelport)", defaultCredId: 209, defaultOfficeId: 94 },
  { code: 3, label: "Supplier #3 (FlyDubai - FZ)", defaultCredId: 210, defaultOfficeId: 0 },
  { code: 11, label: "Supplier #11 (Jazeera Airways - J9)", defaultCredId: 234, defaultOfficeId: 0 },
  { code: 17, label: "Supplier #17 (Air Arabia - G9)", defaultCredId: 137, defaultOfficeId: 0 },
  { code: 21, label: "Supplier #21 (AirBlue - PA)", defaultCredId: 217, defaultOfficeId: 0 },
  { code: 22, label: "Supplier #22 (NDC / Qatar - QR)", defaultCredId: 219, defaultOfficeId: 97 },
  { code: 33, label: "Supplier #33 (Travelport REST)", defaultCredId: 218, defaultOfficeId: 96 },
];

export const AIRPORT_DIRECTORY = [
  { code: "ISB", city: "Islamabad", name: "Islamabad Intl" },
  { code: "KHI", city: "Karachi", name: "Jinnah Intl" },
  { code: "LHE", city: "Lahore", name: "Allama Iqbal Intl" },
  { code: "SKT", city: "Sialkot", name: "Sialkot Intl" },
  { code: "DXB", city: "Dubai", name: "Dubai Intl" },
  { code: "SHJ", city: "Sharjah", name: "Sharjah Intl" },
  { code: "AUH", city: "Abu Dhabi", name: "Zayed Intl" },
  { code: "JNB", city: "Johannesburg", name: "O.R. Tambo Intl" },
  { code: "KWI", city: "Kuwait City", name: "Kuwait Intl" },
  { code: "JED", city: "Jeddah", name: "King Abdulaziz Intl" },
  { code: "RUH", city: "Riyadh", name: "King Khalid Intl" },
  { code: "COK", city: "Kochi", name: "Cochin Intl" },
  { code: "CMB", city: "Colombo", name: "Bandaranaike Intl" },
  { code: "MCT", city: "Muscat", name: "Muscat Intl" },
  { code: "IST", city: "Istanbul", name: "Istanbul Airport" },
  { code: "LHR", city: "London", name: "Heathrow" },
];

export interface CertificationScenario {
  id: number;
  title: string;
  badge: string;
  tripType: TripType;
  supplierCode: number;
  preferredAirline: string;
  expectedBrandHint: string;
  pax: PaxQuantity;
  remarks: string;
  buildLegs: (formatOffsetDate: (daysFromNow: number) => string) => OndSearchLeg[];
}

export const CERTIFICATION_SCENARIOS: CertificationScenario[] = [
  {
    id: 1,
    title: "Test #1: ISB–KHI–ISB (Freedom)",
    badge: "Sup 2 • 1 ADT • Void & Cancel",
    tripType: "R",
    supplierCode: 2,
    preferredAirline: "",
    expectedBrandHint: "Freedom",
    pax: { adt: 1, chd: 0, inf: 0 },
    remarks: "Return Booking • Brand: Freedom • Issue Ticket, Void Ticket & Cancel PNR",
    buildLegs: (d) => [
      { originLocation: "ISB", destinationLocation: "KHI", departureDate: d(20) },
      { originLocation: "KHI", destinationLocation: "ISB", departureDate: d(25) },
    ],
  },
  {
    id: 2,
    title: "Test #2: DXB–JNB–DXB (ET Connecting)",
    badge: "Sup 2 • 1A 2C • Reprice + Issue",
    tripType: "R",
    supplierCode: 2,
    preferredAirline: "ET",
    expectedBrandHint: "Standard / Connecting",
    pax: { adt: 1, chd: 2, inf: 0 },
    remarks: "ET Connecting Flight • Create PNR → Reprice Booking → Issue Ticket",
    buildLegs: (d) => [
      { originLocation: "DXB", destinationLocation: "JNB", departureDate: d(25) },
      { originLocation: "JNB", destinationLocation: "DXB", departureDate: d(32) },
    ],
  },
  {
    id: 3,
    title: "Test #3: DXB–KWI–JED (J9 Multi-City)",
    badge: "Sup 11 • 2A 1C 1I • Seat+Meal+Bag",
    tripType: "M",
    supplierCode: 11,
    preferredAirline: "J9",
    expectedBrandHint: "J9 Value/Extra",
    pax: { adt: 2, chd: 1, inf: 1 },
    remarks: ">1 Day Break in KWI • Seat + Meal + Baggage Ancillaries → Issue Ticket",
    buildLegs: (d) => [
      { originLocation: "DXB", destinationLocation: "KWI", departureDate: d(22) },
      { originLocation: "KWI", destinationLocation: "JED", departureDate: d(25) },
    ],
  },
  {
    id: 4,
    title: "Test #4: DXB–ISB (PA Flexi)",
    badge: "Sup 21 • 2A 1C 1I • Seat+Bag",
    tripType: "O",
    supplierCode: 21,
    preferredAirline: "PA",
    expectedBrandHint: "Flexi",
    pax: { adt: 2, chd: 1, inf: 1 },
    remarks: "One-Way PA Flexi • Seat + Baggage Ancillaries → Issue Ticket",
    buildLegs: (d) => [
      { originLocation: "DXB", destinationLocation: "ISB", departureDate: d(18) },
    ],
  },
  {
    id: 5,
    title: "Test #5: DXB–SKT–DXB (FZ Value+Flex)",
    badge: "Sup 3 • 2A 1C 1I • Meal+Bag",
    tripType: "R",
    supplierCode: 3,
    preferredAirline: "FZ",
    expectedBrandHint: "Value + Flex",
    pax: { adt: 2, chd: 1, inf: 1 },
    remarks: "Round-Trip FZ (Outbound Value + Inbound Flex) • Meal + Baggage → Issue Ticket",
    buildLegs: (d) => [
      { originLocation: "DXB", destinationLocation: "SKT", departureDate: d(24) },
      { originLocation: "SKT", destinationLocation: "DXB", departureDate: d(30) },
    ],
  },
];

export function formatOffsetDateDDMMYYYY(daysFromToday: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysFromToday);
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yyyy = dt.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}