"use client";

import React, { useMemo, useState } from "react";
import {
  BrandOption,
  CabinCode,
  NormalizedFlightOffer,
  SearchCriteriaState,
  TripType,
} from "@/types/airfare";
import { AIRPORT_DIRECTORY, CertificationScenario } from "@/lib/presets";

interface FlightSearchSectionProps {
  criteria: SearchCriteriaState;
  setCriteria: React.Dispatch<React.SetStateAction<SearchCriteriaState>>;
  activeScenario: CertificationScenario | null;
  onSearch: () => void;
  searching: boolean;
  wsStatusText: string;
  offers: NormalizedFlightOffer[];
  selectedOffer: NormalizedFlightOffer | null;
  onSelectOffer: (offer: NormalizedFlightOffer) => void;
  selectedBrandsByOnd: Record<number, BrandOption>;
  onSelectBrandForOnd: (ondID: number, brand: BrandOption) => void;
  onFetchSeparateBrands: (offer: NormalizedFlightOffer) => Promise<void>;
  fetchingBrands: boolean;
  onFetchFareRules: (offer: NormalizedFlightOffer) => Promise<void>;
  fetchingRules: boolean;
  fareRulesData: {
    miniRules: Array<Record<string, unknown>>;
    airFareRule: Array<Record<string, unknown>>;
  } | null;
  onValidateSelectedOffer: () => Promise<void>;
  validatingFare: boolean;
}

export default function FlightSearchSection({
  criteria,
  setCriteria,
  activeScenario,
  onSearch,
  searching,
  wsStatusText,
  offers,
  selectedOffer,
  onSelectOffer,
  selectedBrandsByOnd,
  onSelectBrandForOnd,
  onFetchSeparateBrands,
  fetchingBrands,
  onFetchFareRules,
  fetchingRules,
  fareRulesData,
  onValidateSelectedOffer,
  validatingFare,
}: FlightSearchSectionProps) {
  const [airlineFilter, setAirlineFilter] = useState("");
  const [selectedSupplierTab, setSelectedSupplierTab] = useState<number | "ALL">(
    "ALL"
  );
  const [showRulesModal, setShowRulesModal] = useState(false);

  const handleTripTypeChange = (tripType: TripType) => {
    setCriteria((prev) => {
      const first = prev.ondPairs[0] || {
        originLocation: "ISB",
        destinationLocation: "KHI",
        departureDate: "",
      };
      if (tripType === "O") {
        return { ...prev, tripType, ondPairs: [first] };
      }
      if (tripType === "R") {
        const second = prev.ondPairs[1] || {
          originLocation: first.destinationLocation,
          destinationLocation: first.originLocation,
          departureDate: first.departureDate,
        };
        return { ...prev, tripType, ondPairs: [first, second] };
      }
      const legs =
        prev.ondPairs.length >= 2
          ? prev.ondPairs
          : [
              first,
              {
                originLocation: first.destinationLocation,
                destinationLocation: "JED",
                departureDate: first.departureDate,
              },
            ];
      return { ...prev, tripType, ondPairs: legs };
    });
  };

  const updateLeg = (
    idx: number,
    field: "originLocation" | "destinationLocation" | "departureDate",
    val: string
  ) => {
    setCriteria((prev) => {
      const next = [...prev.ondPairs];
      next[idx] = {
        ...next[idx],
        [field]: field === "departureDate" ? val : val.toUpperCase(),
      };
      if (prev.tripType === "R" && idx === 0 && next[1]) {
        if (field === "originLocation") next[1].destinationLocation = val.toUpperCase();
        if (field === "destinationLocation") next[1].originLocation = val.toUpperCase();
      }
      return { ...prev, ondPairs: next };
    });
  };

  const addMultiCityLeg = () => {
    setCriteria((prev) => {
      const last = prev.ondPairs[prev.ondPairs.length - 1];
      return {
        ...prev,
        ondPairs: [
          ...prev.ondPairs,
          {
            originLocation: last?.destinationLocation || "KWI",
            destinationLocation: "JED",
            departureDate: last?.departureDate || "",
          },
        ],
      };
    });
  };

  const removeMultiCityLeg = (idx: number) => {
    setCriteria((prev) => ({
      ...prev,
      ondPairs: prev.ondPairs.filter((_, i) => i !== idx),
    }));
  };

  const formatHHMM = (t?: string) => {
    if (!t || t.length < 4) return t || "--:--";
    return `${t.slice(0, 2)}:${t.slice(2, 4)}`;
  };

  const formatDuration = (d?: string) => {
    if (!d || d.length < 4) return d || "";
    return `${parseInt(d.slice(0, 2), 10)}h ${d.slice(2, 4)}m`;
  };

  const isBrandAllowedByMatrix = (
    offer: NormalizedFlightOffer,
    targetOndId: number,
    candidateBrandId: string
  ): boolean => {
    const matrix = offer.combinationMatrix;
    if (!matrix || Object.keys(matrix).length === 0) return true;
    if (targetOndId === 0) {
      return Object.prototype.hasOwnProperty.call(matrix, candidateBrandId);
    }
    const ond0Brand = selectedBrandsByOnd[0]?.brandId;
    if (!ond0Brand) return true;
    const level1 = matrix[ond0Brand];
    if (Array.isArray(level1)) {
      return level1.includes(candidateBrandId);
    }
    if (level1 && typeof level1 === "object") {
      const level1Map = level1 as Record<string, unknown>;
      if (targetOndId === 1) {
        return Object.prototype.hasOwnProperty.call(level1Map, candidateBrandId);
      }
      const ond1Brand = selectedBrandsByOnd[1]?.brandId;
      if (!ond1Brand) return true;
      const level2 = level1Map[ond1Brand];
      if (Array.isArray(level2)) {
        return level2.includes(candidateBrandId);
      }
    }
    return true;
  };

  const supplierCounts = useMemo(() => {
    const counts = new Map<number, number>();
    offers.forEach((o) => {
      counts.set(o.supplierCode, (counts.get(o.supplierCode) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => a[0] - b[0]);
  }, [offers]);

  const filteredOffers = useMemo(() => {
    return offers
      .filter((o) => {
        if (
          selectedSupplierTab !== "ALL" &&
          o.supplierCode !== selectedSupplierTab
        ) {
          return false;
        }
        if (!airlineFilter.trim()) return true;
        return o.issuingAirline
          .toLowerCase()
          .includes(airlineFilter.trim().toLowerCase());
      })
      .sort((a, b) => a.total - b.total);
  }, [offers, selectedSupplierTab, airlineFilter]);

  return (
    <section className="space-y-5">
      {/* Search Hero Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {activeScenario && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs text-blue-900">
            <div>
              <span className="font-bold">{activeScenario.title}:</span>{" "}
              <span>{activeScenario.remarks}</span>
            </div>
            <span className="rounded-md bg-blue-600 px-2 py-0.5 font-semibold text-white">
              Target Brand: {activeScenario.expectedBrandHint}
            </span>
          </div>
        )}

        {/* Trip Type & Search Mode Row */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: "O", label: "One Way" },
                { id: "R", label: "Round Trip" },
                { id: "M", label: "Multi-City" },
              ] as Array<{ id: TripType; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTripTypeChange(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  criteria.tripType === tab.id
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={criteria.command === "CalendarSearchRQ"}
                onChange={(e) =>
                  setCriteria((p) => ({
                    ...p,
                    command: e.target.checked
                      ? "CalendarSearchRQ"
                      : "FlightSearchRQ",
                  }))
                }
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Calendar Search (±3 Days)</span>
            </label>

            <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={criteria.nonStop}
                onChange={(e) =>
                  setCriteria((p) => ({ ...p, nonStop: e.target.checked }))
                }
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Direct Flights Only</span>
            </label>
          </div>
        </div>

        {/* Origin-Destination Legs */}
        <div className="space-y-2.5">
          {criteria.ondPairs.map((leg, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-12 items-end"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase text-slate-500">
                  Leg {idx + 1} • From (IATA)
                </label>
                <input
                  list="airports-list"
                  value={leg.originLocation}
                  maxLength={3}
                  onChange={(e) =>
                    updateLeg(idx, "originLocation", e.target.value)
                  }
                  placeholder="ISB"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold uppercase text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase text-slate-500">
                  To (IATA)
                </label>
                <input
                  list="airports-list"
                  value={leg.destinationLocation}
                  maxLength={3}
                  onChange={(e) =>
                    updateLeg(idx, "destinationLocation", e.target.value)
                  }
                  placeholder="KHI"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold uppercase text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold uppercase text-slate-500">
                  Departure (DD-MM-YYYY)
                </label>
                <input
                  type="text"
                  value={leg.departureDate}
                  onChange={(e) =>
                    updateLeg(idx, "departureDate", e.target.value)
                  }
                  placeholder="DD-MM-YYYY"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-1 flex justify-end">
                {criteria.tripType === "M" && criteria.ondPairs.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeMultiCityLeg(idx)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          ))}

          {criteria.tripType === "M" && (
            <button
              type="button"
              onClick={addMultiCityLeg}
              className="rounded-lg border border-dashed border-blue-400 bg-blue-50/50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
            >
              + Add Another Flight Leg
            </button>
          )}
        </div>

        <datalist id="airports-list">
          {AIRPORT_DIRECTORY.map((a) => (
            <option key={a.code} value={a.code}>
              {a.city} — {a.name}
            </option>
          ))}
        </datalist>

        {/* Passengers, Cabin, Preferred Airline & Search Button */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-6 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600">
              Adults (12+)
            </label>
            <input
              type="number"
              min={1}
              max={9}
              value={criteria.paxQuantity.adt}
              onChange={(e) =>
                setCriteria((p) => ({
                  ...p,
                  paxQuantity: {
                    ...p.paxQuantity,
                    adt: Math.max(1, Math.min(9, Number(e.target.value))),
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600">
              Children (2–11)
            </label>
            <input
              type="number"
              min={0}
              max={8}
              value={criteria.paxQuantity.chd}
              onChange={(e) =>
                setCriteria((p) => ({
                  ...p,
                  paxQuantity: {
                    ...p.paxQuantity,
                    chd: Math.max(0, Math.min(8, Number(e.target.value))),
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600">
              Infants (&lt;2)
            </label>
            <input
              type="number"
              min={0}
              max={criteria.paxQuantity.adt}
              value={criteria.paxQuantity.inf}
              onChange={(e) =>
                setCriteria((p) => ({
                  ...p,
                  paxQuantity: {
                    ...p.paxQuantity,
                    inf: Math.max(
                      0,
                      Math.min(p.paxQuantity.adt, Number(e.target.value))
                    ),
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600">
              Cabin Class
            </label>
            <select
              value={criteria.cabin}
              onChange={(e) =>
                setCriteria((p) => ({ ...p, cabin: e.target.value as CabinCode }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-semibold"
            >
              <option value="Y">Economy (Y)</option>
              <option value="W">Premium Economy (W)</option>
              <option value="M">Standard Economy (M)</option>
              <option value="C">Business (C)</option>
              <option value="F">First Class (F)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600">
              Preferred Airline
            </label>
            <input
              type="text"
              placeholder="All (or ET, J9, PA, FZ)"
              value={criteria.preferredAirline}
              onChange={(e) =>
                setCriteria((p) => ({
                  ...p,
                  preferredAirline: e.target.value.toUpperCase(),
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={onSearch}
              disabled={searching}
              className="w-full rounded-xl bg-linear-to-r from-sky-600 via-blue-600 to-indigo-700 px-4 py-2.5 text-sm font-extrabold text-white shadow-md hover:from-sky-700 hover:to-indigo-800 disabled:opacity-60 transition"
            >
              {searching ? "Searching Live..." : "Search Flights"}
            </button>
          </div>
        </div>

        {wsStatusText && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs text-slate-200">
            <span className="font-mono">{wsStatusText}</span>
            <span className="font-bold text-sky-400">
              {offers.length} Flight Offers Loaded
            </span>
          </div>
        )}
      </div>

      {/* Empty Search Diagnostic Helper */}
      {!searching && wsStatusText && offers.length === 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1">
          <div className="font-extrabold">
            0 Flight Cards Returned for Current Query
          </div>
          <p>
            Right sidebar ke <strong>Executed Logs → Air Search → Inspect</strong> par click kar ke supplier ka response frame check karein (maslan agar کسی specific date ya supplier par seat available na ho, ya <code>Agency Code</code> / <code>Preferred Airline</code> filter match na kar raha ho).
          </p>
        </div>
      )}

      {/* Live Flight Results */}
      {offers.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-base font-extrabold text-slate-900 mr-2">
                Live Flights ({filteredOffers.length})
              </h2>
              <button
                type="button"
                onClick={() => setSelectedSupplierTab("ALL")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  selectedSupplierTab === "ALL"
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-700"
                }`}
              >
                All ({offers.length})
              </button>
              {supplierCounts.map(([supCode, count]) => (
                <button
                  key={supCode}
                  type="button"
                  onClick={() => setSelectedSupplierTab(supCode)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    selectedSupplierTab === supCode
                      ? "bg-blue-600 text-white"
                      : "bg-white border border-slate-200 text-slate-700"
                  }`}
                >
                  Supplier #{supCode} ({count})
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Filter airline code (PK, ET, FZ, PA)..."
              value={airlineFilter}
              onChange={(e) => setAirlineFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
          </div>

          <div className="space-y-3">
            {filteredOffers.map((offer) => {
              const isSelected = selectedOffer?.id === offer.id;
              return (
                <div
                  key={offer.id}
                  className={`rounded-2xl border transition ${
                    isSelected
                      ? "border-blue-600 bg-blue-50/25 shadow-md ring-2 ring-blue-500/20"
                      : "border-slate-200 bg-white hover:border-blue-300 shadow-sm"
                  } p-4`}
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    {/* Flight Legs Summary */}
                    <div className="flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-white">
                          {offer.issuingAirline || "AIR"}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          Supplier #{offer.supplierCode} • Rec #{offer.recid}
                        </span>
                        {offer.instantTicketing && (
                          <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            Instant Ticketing
                          </span>
                        )}
                        {offer.brandedFareSupported && (
                          <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                            {offer.brandedFareSeparate
                              ? "Branded Fares (API)"
                              : "Branded Fares Included"}
                          </span>
                        )}
                      </div>

                      {offer.ondPairs.map((ond) => {
                        const firstSeg = ond.segments[0];
                        const lastSeg = ond.segments[ond.segments.length - 1];
                        const stopsCount = Math.max(0, ond.segments.length - 1);
                        return (
                          <div
                            key={ond.ondID}
                            className="grid grid-cols-12 items-center gap-2 rounded-xl bg-slate-50 p-3 border border-slate-100"
                          >
                            <div className="col-span-4">
                              <div className="text-lg font-extrabold text-slate-900">
                                {formatHHMM(firstSeg?.depTime)}{" "}
                                <span className="text-xs font-bold text-blue-700">
                                  {firstSeg?.depAirport}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {firstSeg?.depDate} •{" "}
                                {ond.segments
                                  .map(
                                    (s) =>
                                      `${s.mktgAirline}-${s.flightNo} (${s.rbd})`
                                  )
                                  .join(" → ")}
                              </div>
                            </div>

                            <div className="col-span-4 text-center">
                              <div className="text-xs font-semibold text-slate-600">
                                {formatDuration(ond.duration)}
                              </div>
                              <div className="my-1 h-px w-full bg-slate-300 relative">
                                <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-slate-50 px-1.5 text-[10px] font-bold text-slate-500">
                                  {stopsCount === 0
                                    ? "Non-stop"
                                    : `${stopsCount} Stop (${ond.segments
                                        .slice(0, -1)
                                        .map((s) => s.arrAirport)
                                        .join(", ")})`}
                                </span>
                              </div>
                            </div>

                            <div className="col-span-4 text-right">
                              <div className="text-lg font-extrabold text-slate-900">
                                <span className="text-xs font-bold text-blue-700">
                                  {lastSeg?.arrAirport}
                                </span>{" "}
                                {formatHHMM(lastSeg?.arrTime)}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {lastSeg?.arrDate} • Cabin{" "}
                                {firstSeg?.cabin || "Y"}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Price & Select Action */}
                    <div className="flex flex-row items-center justify-between gap-3 border-t border-slate-200 pt-3 lg:w-64 lg:flex-col lg:items-end lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
                      <div className="lg:text-right">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Base {offer.baseFare} + Tax {offer.tax}
                        </div>
                        <div className="text-xl font-black text-slate-900">
                          {offer.currency} {offer.total.toLocaleString()}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 lg:justify-end">
                        <button
                          type="button"
                          onClick={async () => {
                            onSelectOffer(offer);
                            await onFetchFareRules(offer);
                            setShowRulesModal(true);
                          }}
                          disabled={fetchingRules}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Fare Rules
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectOffer(offer)}
                          className={`rounded-xl px-4 py-2 text-xs font-extrabold text-white shadow-sm transition ${
                            isSelected
                              ? "bg-emerald-600 hover:bg-emerald-700"
                              : "bg-blue-600 hover:bg-blue-700"
                          }`}
                        >
                          {isSelected ? "Selected ✓" : "Select Flight"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Branded Fares & Validate Step */}
                  {isSelected && (
                    <div className="mt-4 border-t border-blue-200 pt-4 space-y-4">
                      {offer.brandedFareSupported &&
                        offer.brandedFareSeparate &&
                        offer.brands.length === 0 && (
                          <div className="flex items-center justify-between rounded-xl bg-indigo-50 border border-indigo-200 p-3">
                            <span className="text-xs font-semibold text-indigo-900">
                              This supplier requires a separate Get Brands API
                              call before Validate Fare.
                            </span>
                            <button
                              type="button"
                              onClick={() => onFetchSeparateBrands(offer)}
                              disabled={fetchingBrands}
                              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                            >
                              {fetchingBrands
                                ? "Loading Brands..."
                                : "1. Fetch Fare Brands"}
                            </button>
                          </div>
                        )}

                      {offer.brands.length > 0 && (
                        <div className="space-y-3">
                          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                            Choose Fare Brand (Per Journey Leg)
                          </div>
                          {offer.ondPairs.map((ond) => {
                            const legBrands = offer.brands.filter(
                              (b) => Number(b.ondID) === Number(ond.ondID)
                            );
                            if (legBrands.length === 0) return null;
                            return (
                              <div key={ond.ondID} className="space-y-2">
                                <div className="text-xs font-bold text-blue-800">
                                  Leg {ond.ondID + 1}:{" "}
                                  {ond.segments[0]?.depAirport} →{" "}
                                  {
                                    ond.segments[ond.segments.length - 1]
                                      ?.arrAirport
                                  }
                                </div>
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                                  {legBrands.map((brand) => {
                                    const picked =
                                      selectedBrandsByOnd[ond.ondID]
                                        ?.brandId === brand.brandId;
                                    const allowed = isBrandAllowedByMatrix(
                                      offer,
                                      ond.ondID,
                                      brand.brandId
                                    );
                                    return (
                                      <button
                                        key={`${ond.ondID}-${brand.brandId}`}
                                        type="button"
                                        disabled={!allowed}
                                        onClick={() =>
                                          onSelectBrandForOnd(ond.ondID, brand)
                                        }
                                        className={`rounded-xl border p-3 text-left transition ${
                                          picked
                                            ? "border-blue-600 bg-blue-600 text-white shadow"
                                            : allowed
                                            ? "border-slate-200 bg-white hover:border-blue-400"
                                            : "border-slate-200 bg-slate-100 opacity-50 cursor-not-allowed"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between">
                                          <span className="text-xs font-extrabold uppercase">
                                            {brand.brandName}
                                          </span>
                                          <span className="text-xs font-black">
                                            {brand.currency} {brand.total}
                                          </span>
                                        </div>
                                        {brand.inclusions && (
                                          <ul
                                            className={`mt-2 space-y-0.5 text-[11px] ${
                                              picked
                                                ? "text-blue-100"
                                                : "text-slate-600"
                                            }`}
                                          >
                                            {Object.entries(brand.inclusions)
                                              .slice(0, 4)
                                              .map(([k, v]) => (
                                                <li key={k}>
                                                  • {k}: <strong>{v}</strong>
                                                </li>
                                              ))}
                                          </ul>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={onValidateSelectedOffer}
                          disabled={validatingFare}
                          className="rounded-xl bg-linear-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs font-extrabold text-white shadow hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
                        >
                          {validatingFare
                            ? "Validating Live Fare..."
                            : "Confirm & Validate Fare →"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Fare Rules Popup Modal */}
      {showRulesModal && fareRulesData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Fare Rules &amp; Penalties
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700"
              >
                Close ✕
              </button>
            </div>
            <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-xs text-slate-800 border border-slate-200">
              {JSON.stringify(fareRulesData, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}