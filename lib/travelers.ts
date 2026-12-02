import { TravelerFormItem } from "@/types/airfare";

export function buildDefaultTravelers(pax: {
  adt: number;
  chd: number;
  inf: number;
}): TravelerFormItem[] {
  const list: TravelerFormItem[] = [];
  for (let i = 1; i <= pax.adt; i++) {
    list.push({
      code: `AD${i}`,
      paxType: "ADT",
      gender: i % 2 === 1 ? "Male" : "Female",
      salutation: i % 2 === 1 ? "Mr" : "Mrs",
      givenName: i === 1 ? "ALI" : `ADULT${i}`,
      surName: "KHAN",
      birthDate: "15-05-1990",
      docType: "1",
      documentNumber: `PK10020${i}`,
      docIssueCountry: "PK",
      expiryDate: "20-10-2030",
      nationality: "PK",
      leadPax: i === 1,
      email: "info@airfaremasters.pk",
      phone: "3084813513",
      countryCode: "PK",
      telephoneCode: "92",
    });
  }
  for (let i = 1; i <= pax.chd; i++) {
    list.push({
      code: `CH${i}`,
      paxType: "CHD",
      gender: i % 2 === 1 ? "Male" : "Female",
      salutation: i % 2 === 1 ? "Mstr" : "Miss",
      givenName: `CHILD${i}`,
      surName: "KHAN",
      birthDate: "10-06-2018",
      docType: "1",
      documentNumber: `PK30040${i}`,
      docIssueCountry: "PK",
      expiryDate: "20-10-2030",
      nationality: "PK",
      leadPax: false,
      email: "info@airfaremasters.pk",
      phone: "3084813513",
      countryCode: "PK",
      telephoneCode: "92",
    });
  }
  for (let i = 1; i <= pax.inf; i++) {
    list.push({
      code: `IN${i}`,
      paxType: "INF",
      gender: "Male",
      salutation: "Mstr",
      givenName: `INFANT${i}`,
      surName: "KHAN",
      birthDate: "12-03-2025",
      docType: "1",
      documentNumber: `PK50060${i}`,
      docIssueCountry: "PK",
      expiryDate: "20-10-2030",
      nationality: "PK",
      leadPax: false,
      email: "info@airfaremasters.pk",
      phone: "3084813513",
      countryCode: "PK",
      telephoneCode: "92",
    });
  }
  return list;
}