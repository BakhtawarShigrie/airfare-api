"use client";

import React, { useState } from "react";
import {
  BaggageCatalogGroup,
  BaggageCatalogOption,
  BaggageCatalogResponse,
  MealCatalogGroup,
  MealCatalogOption,
  MealCatalogResponse,
  NormalizedFlightOffer,
  SeatCatalogGroup,
  SeatMapCatalogResponse,
  SeatRowOption,
  SeatUnitOption,
  SelectedBaggageItem,
  SelectedMealItem,
  SelectedSeatItem,
  TravelerFormItem,
  ValidateFareFlags,
} from "@/types/airfare";

interface AncillarySelectorProps {
  offer: NormalizedFlightOffer;
  travelers: TravelerFormItem[];
  flags: ValidateFareFlags;
  baggageCatalog: BaggageCatalogResponse | null;
  mealCatalog: MealCatalogResponse | null;
  seatMapCatalog: SeatMapCatalogResponse | null;
  onFetchBaggage: () => Promise<void>;
  onFetchMeal: () => Promise<void>;
  onFetchSeatMap: () => Promise<void>;
  loadingType: string | null;
  selectedSeats: SelectedSeatItem[];
  setSelectedSeats: React.Dispatch<React.SetStateAction<SelectedSeatItem[]>>;
  selectedMeals: SelectedMealItem[];
  setSelectedMeals: React.Dispatch<React.SetStateAction<SelectedMealItem[]>>;
  selectedBaggage: SelectedBaggageItem[];
  setSelectedBaggage: React.Dispatch<React.SetStateAction<SelectedBaggageItem[]>>;
  onValidateAncillaries: () => Promise<void>;
  validatingAncillaries: boolean;
  isPostBookMode: boolean;
  onSavePostBookAncillaries: () => Promise<void>;
  savingPostBookAncillaries: boolean;
}

export default function AncillarySelector({
  offer,
  travelers,
  flags,
  baggageCatalog,
  mealCatalog,
  seatMapCatalog,
  onFetchBaggage,
  onFetchMeal,
  onFetchSeatMap,
  loadingType,
  selectedSeats,
  setSelectedSeats,
  selectedMeals,
  setSelectedMeals,
  selectedBaggage,
  setSelectedBaggage,
  onValidateAncillaries,
  validatingAncillaries,
  isPostBookMode,
  onSavePostBookAncillaries,
  savingPostBookAncillaries,
}: AncillarySelectorProps) {
  const [activePaxCode, setActivePaxCode] = useState<string>(
    travelers[0]?.code || "AD1"
  );
  const [activeOndIdx, setActiveOndIdx] = useState<number>(0);

  const resolvedPaxCode = travelers.some((t) => t.code === activePaxCode)
    ? activePaxCode
    : travelers[0]?.code || "AD1";

  const currentOnd = offer.ondPairs[activeOndIdx] || offer.ondPairs[0];
  const fromAirport = currentOnd?.segments[0]?.depAirport || "";
  const toAirport =
    currentOnd?.segments[currentOnd.segments.length - 1]?.arrAirport || "";

  const baggageGroups: BaggageCatalogGroup[] =
    baggageCatalog?.response?.content?.flightBaggageResponse
      ?.onDBaggageDetailsResponse || [];

  const mealGroups: MealCatalogGroup[] =
    mealCatalog?.response?.content?.flightMealResponse?.mealDetailsResponse ||
    [];

  const seatGroups: SeatCatalogGroup[] =
    seatMapCatalog?.response?.content?.flightSeatResponse
      ?.seatDetailsResponse || [];

  const toggleSeat = (
    ondID: number,
    segID: number,
    seatDesignator: string,
    charge: number,
    currency: string,
    sealed: string,
    supplerSpecific?: Record<string, unknown>
  ) => {
    setSelectedSeats((prev) => {
      const exists = prev.find(
        (s) =>
          s.ondID === ondID &&
          s.segID === segID &&
          s.paxCode === resolvedPaxCode &&
          s.seatDesignator === seatDesignator
      );
      const filtered = prev.filter(
        (s) =>
          !(
            s.ondID === ondID &&
            s.segID === segID &&
            s.paxCode === resolvedPaxCode
          )
      );
      if (exists) return filtered;
      return [
        ...filtered,
        {
          ondID,
          segID,
          from: fromAirport,
          to: toAirport,
          paxCode: resolvedPaxCode,
          seatDesignator,
          charge,
          currency,
          sealed,
          supplerSpecific,
        },
      ];
    });
  };

  const toggleMeal = (
    ondID: number,
    segID: number,
    meal: MealCatalogOption
  ) => {
    setSelectedMeals((prev) => {
      const exists = prev.find(
        (m) =>
          m.ondID === ondID &&
          m.segID === segID &&
          m.paxCode === resolvedPaxCode &&
          m.code === meal.code
      );
      const filtered = prev.filter(
        (m) =>
          !(
            m.ondID === ondID &&
            m.segID === segID &&
            m.paxCode === resolvedPaxCode
          )
      );
      if (exists) return filtered;
      return [
        ...filtered,
        {
          ondID,
          segID,
          from: fromAirport,
          to: toAirport,
          paxCode: resolvedPaxCode,
          code: String(meal.code || ""),
          name: String(meal.name || meal.description || meal.code || ""),
          description: String(meal.description || meal.name || ""),
          charge: Number(meal.charge || 0),
          currency: String(meal.currency || offer.currency || "PKR"),
          sealed: String(meal.sealed || ""),
          supplerSpecific: meal.supplerSpecific,
        },
      ];
    });
  };

  const toggleBaggage = (
    ondID: number,
    segID: number,
    bag: BaggageCatalogOption
  ) => {
    setSelectedBaggage((prev) => {
      const exists = prev.find(
        (b) =>
          b.ondID === ondID &&
          b.segID === segID &&
          b.paxCode === resolvedPaxCode &&
          b.code === bag.code
      );
      const filtered = prev.filter(
        (b) =>
          !(
            b.ondID === ondID &&
            b.segID === segID &&
            b.paxCode === resolvedPaxCode
          )
      );
      if (exists) return filtered;
      return [
        ...filtered,
        {
          ondID,
          segID,
          from: fromAirport,
          to: toAirport,
          paxCode: resolvedPaxCode,
          code: String(bag.code || ""),
          description: String(bag.description || bag.code || ""),
          value: Number(bag.value || 0),
          unit: String(bag.unit || "KG"),
          charge: Number(bag.charge || 0),
          currency: String(bag.currency || offer.currency || "PKR"),
          sealed: String(bag.sealed || ""),
          supplerSpecific: bag.supplerSpecific,
        },
      ];
    });
  };

  const totalAncillaryCost =
    selectedSeats.reduce((sum, x) => sum + x.charge, 0) +
    selectedMeals.reduce((sum, x) => sum + x.charge, 0) +
    selectedBaggage.reduce((sum, x) => sum + x.charge, 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-extrabold text-slate-900">
              Step 2: Seats, Meals &amp; Extra Baggage
            </h3>
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                isPostBookMode
                  ? "bg-purple-100 text-purple-800"
                  : "bg-sky-100 text-sky-800"
              }`}
            >
              {isPostBookMode ? "Post-Booking Mode" : "Pre-Booking Mode"}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Load live supplier catalogs, pick per passenger, and validate or save to PNR.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onFetchSeatMap}
            disabled={loadingType === "seat"}
            className="rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-100"
          >
            {loadingType === "seat" ? "Loading Seats..." : "Load Seat Map"}
            {flags.mandatoryAncillarySeat ? " *" : ""}
          </button>
          <button
            type="button"
            onClick={onFetchMeal}
            disabled={loadingType === "meal"}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
          >
            {loadingType === "meal" ? "Loading Meals..." : "Load Meals"}
            {flags.mandatoryAncillaryMeal ? " *" : ""}
          </button>
          <button
            type="button"
            onClick={onFetchBaggage}
            disabled={loadingType === "baggage"}
            className="rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
          >
            {loadingType === "baggage" ? "Loading Baggage..." : "Load Baggage"}
            {flags.mandatoryAncillaryBaggage ? " *" : ""}
          </button>
        </div>
      </div>

      {/* Passenger & Journey Leg Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase text-slate-500 mr-1">
            Passenger:
          </span>
          {travelers.map((t) => (
            <button
              key={t.code}
              type="button"
              onClick={() => setActivePaxCode(t.code)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                resolvedPaxCode === t.code
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              {t.code} ({t.givenName || t.paxType})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase text-slate-500 mr-1">
            Journey Leg:
          </span>
          {offer.ondPairs.map((ond, idx) => (
            <button
              key={ond.ondID}
              type="button"
              onClick={() => setActiveOndIdx(idx)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                activeOndIdx === idx
                  ? "bg-blue-600 text-white"
                  : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              {ond.segments[0]?.depAirport} →{" "}
              {ond.segments[ond.segments.length - 1]?.arrAirport}
            </button>
          ))}
        </div>
      </div>

      {/* Seat Map Grid */}
      {seatGroups.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase text-slate-700">
            Interactive Seat Map ({resolvedPaxCode})
          </h4>
          {seatGroups
            .filter(
              (g) => Number(g.ondID ?? 0) === Number(currentOnd?.ondID ?? 0)
            )
            .map((group, gIdx) => {
              const segID = Number(group.segInfo?.segID ?? 0);
              const rows: SeatRowOption[] =
                group.decks?.[0]?.cabins?.[0]?.rows || [];
              return (
                <div
                  key={gIdx}
                  className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5"
                >
                  {rows.slice(0, 35).map((r) => (
                    <div
                      key={r.rowNumber}
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      <span className="w-7 text-[11px] font-mono font-bold text-slate-500">
                        R{r.rowNumber}
                      </span>
                      {(r.seats || []).map((seatObj: SeatUnitOption) => {
                        const pricing =
                          seatObj.travelerPricing?.find(
                            (tp) => tp.paxCode === resolvedPaxCode
                          ) || seatObj.travelerPricing?.[0];
                        const available = pricing?.status === "Available";
                        const isPicked = selectedSeats.some(
                          (s) =>
                            s.ondID === Number(currentOnd?.ondID ?? 0) &&
                            s.segID === segID &&
                            s.paxCode === resolvedPaxCode &&
                            s.seatDesignator === seatObj.seat
                        );
                        return (
                          <button
                            key={seatObj.seat}
                            type="button"
                            disabled={!available}
                            onClick={() =>
                              toggleSeat(
                                Number(currentOnd?.ondID ?? 0),
                                segID,
                                seatObj.seat,
                                Number(pricing?.charge || 0),
                                pricing?.currency || offer.currency,
                                pricing?.sealed || "",
                                pricing?.supplerSpecific
                              )
                            }
                            title={`${seatObj.seat} — ${
                              pricing?.status || "N/A"
                            } (${pricing?.currency || ""} ${
                              pricing?.charge || 0
                            })`}
                            className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${
                              isPicked
                                ? "bg-emerald-600 text-white shadow"
                                : available
                                ? "bg-white border border-sky-300 text-slate-800 hover:bg-sky-100"
                                : "bg-slate-200 text-slate-400 cursor-not-allowed"
                            }`}
                          >
                            {seatObj.seat}
                            {available && Number(pricing?.charge || 0) > 0
                              ? ` (${pricing?.charge})`
                              : ""}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              );
            })}
        </div>
      )}

      {/* Meal Options */}
      {mealGroups.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase text-slate-700">
            In-Flight Meals ({resolvedPaxCode})
          </h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {mealGroups
              .filter(
                (g) => Number(g.ondID ?? 0) === Number(currentOnd?.ondID ?? 0)
              )
              .flatMap((g) =>
                (g.meal || []).map((m, idx) => {
                  const segID = Number(g.segInfo?.segID ?? 0);
                  const picked = selectedMeals.some(
                    (sm) =>
                      sm.ondID === Number(currentOnd?.ondID ?? 0) &&
                      sm.segID === segID &&
                      sm.paxCode === resolvedPaxCode &&
                      sm.code === m.code
                  );
                  return (
                    <button
                      key={`${m.code}-${idx}`}
                      type="button"
                      onClick={() =>
                        toggleMeal(Number(currentOnd?.ondID ?? 0), segID, m)
                      }
                      className={`rounded-xl border p-3 text-left transition ${
                        picked
                          ? "border-amber-600 bg-amber-500 text-white"
                          : "border-slate-200 bg-white hover:border-amber-400"
                      }`}
                    >
                      <div className="flex justify-between text-xs font-extrabold">
                        <span>{m.code}</span>
                        <span>
                          {m.currency} {m.charge}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] opacity-90">{m.name}</div>
                    </button>
                  );
                })
              )}
          </div>
        </div>
      )}

      {/* Extra Baggage Options */}
      {baggageGroups.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase text-slate-700">
            Prepaid Extra Baggage ({resolvedPaxCode})
          </h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {baggageGroups
              .filter(
                (g) => Number(g.ondID ?? 0) === Number(currentOnd?.ondID ?? 0)
              )
              .flatMap((g) =>
                (g.baggage || []).map((b, idx) => {
                  const segID = Number(g.segInfo?.[0]?.segID ?? 0);
                  const picked = selectedBaggage.some(
                    (sb) =>
                      sb.ondID === Number(currentOnd?.ondID ?? 0) &&
                      sb.segID === segID &&
                      sb.paxCode === resolvedPaxCode &&
                      sb.code === b.code
                  );
                  return (
                    <button
                      key={`${b.code}-${idx}`}
                      type="button"
                      onClick={() =>
                        toggleBaggage(Number(currentOnd?.ondID ?? 0), segID, b)
                      }
                      className={`rounded-xl border p-3 text-left transition ${
                        picked
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 bg-white hover:border-indigo-400"
                      }`}
                    >
                      <div className="flex justify-between text-xs font-extrabold">
                        <span>{b.code}</span>
                        <span>
                          {b.currency} {b.charge}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] opacity-90">
                        {b.description} ({b.value} {b.unit})
                      </div>
                    </button>
                  );
                })
              )}
          </div>
        </div>
      )}

      {/* Selected Summary & Validate / Post-Book Save Action */}
      {(selectedSeats.length > 0 ||
        selectedMeals.length > 0 ||
        selectedBaggage.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="text-xs text-emerald-950 space-y-0.5">
            <div className="font-extrabold">
              Selected Ancillaries: {selectedSeats.length} Seat(s),{" "}
              {selectedMeals.length} Meal(s), {selectedBaggage.length} Bag(s)
            </div>
            <div>
              Estimated Ancillary Add-on:{" "}
              <strong>
                {offer.currency} {totalAncillaryCost.toLocaleString()}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isPostBookMode ? (
              <button
                type="button"
                onClick={onSavePostBookAncillaries}
                disabled={savingPostBookAncillaries}
                className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-purple-700 disabled:opacity-50"
              >
                {savingPostBookAncillaries
                  ? "Updating PNR Ancillaries..."
                  : "Save Post-Book Ancillaries to PNR →"}
              </button>
            ) : (
              <button
                type="button"
                onClick={onValidateAncillaries}
                disabled={validatingAncillaries}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-emerald-700 disabled:opacity-50"
              >
                {validatingAncillaries
                  ? "Validating Ancillaries..."
                  : "Validate Selected Ancillaries →"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}