"use client";

import React from "react";
import { PnrResponseData, TravelerFormItem } from "@/types/airfare";

interface BookingAndPnrDeskProps {
  mode: "passengers" | "ticketing";
  onBack?: () => void;
  travelers: TravelerFormItem[];
  setTravelers: React.Dispatch<React.SetStateAction<TravelerFormItem[]>>;
  validatedFare: {
    baseFare: string;
    tax: string;
    total: number;
    currency: string;
  } | null;
  instantTicketingSupported: boolean;
  instantIssue: boolean;
  setInstantIssue: (v: boolean) => void;
  onCreatePnr: () => Promise<void>;
  creatingPnr: boolean;
  hasSealedToken: boolean;

  // Post-Booking & PNR Operations
  bookingRefId: string;
  setBookingRefId: (v: string) => void;
  pnrLocator: string;
  pnrResponse: PnrResponseData | null;
  onRetrievePnr: (confirmScheduleChange?: boolean) => Promise<void>;
  onUpdatePassport: () => Promise<void>;
  onRepriceFlow: () => Promise<void>;
  onIssueTicket: () => Promise<void>;
  onVoidTicket: () => Promise<void>;
  onCancelPnr: () => Promise<void>;
  onLoadPostBookSeatMap: () => Promise<void>;
  onLoadPostBookBaggage: () => Promise<void>;
  busyAction: string | null;
}

export default function BookingAndPnrDesk({
  mode,
  onBack,
  travelers,
  setTravelers,
  validatedFare,
  instantTicketingSupported,
  instantIssue,
  setInstantIssue,
  onCreatePnr,
  creatingPnr,
  hasSealedToken,
  bookingRefId,
  setBookingRefId,
  pnrLocator,
  pnrResponse,
  onRetrievePnr,
  onUpdatePassport,
  onRepriceFlow,
  onIssueTicket,
  onVoidTicket,
  onCancelPnr,
  onLoadPostBookSeatMap,
  onLoadPostBookBaggage,
  busyAction,
}: BookingAndPnrDeskProps) {
  const updateTraveler = (
    idx: number,
    field: keyof TravelerFormItem,
    value: string | boolean
  ) => {
    setTravelers((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const tripDetailRS = pnrResponse?.response?.content?.tripDetailRS;
  const uiData = tripDetailRS?.tripDetailsUiData?.response;
  const warningMsg = pnrResponse?.response?.content?.warning?.message;

  const extractedTickets: string[] = [];
  (uiData?.travelerInfo || []).forEach((t) => {
    (t.eTickets || []).forEach((et) => {
      if (et.eTicketNumber) extractedTickets.push(et.eTicketNumber);
    });
  });

  if (mode === "passengers") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Step 4: Passenger &amp; Passport Details
            </h3>
            <p className="text-xs text-slate-500">
              Review or edit traveler names, DOB (DD-MM-YYYY), and passport details before booking.
            </p>
          </div>
          {validatedFare && (
            <div className="rounded-xl bg-slate-900 px-3.5 py-2 text-right text-white">
              <div className="text-[10px] uppercase text-slate-400">
                Validated Total Fare
              </div>
              <div className="text-sm font-black text-emerald-400">
                {validatedFare.currency} {validatedFare.total.toLocaleString()}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {travelers.map((t, idx) => (
            <div
              key={t.code}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-blue-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                  {t.code} —{" "}
                  {t.paxType === "ADT"
                    ? "Adult (12+)"
                    : t.paxType === "CHD"
                    ? "Child (2–11)"
                    : "Infant (<2)"}
                </span>
                {t.leadPax && (
                  <span className="text-[11px] font-bold text-emerald-700">
                    Primary Contact Passenger
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Title
                  </label>
                  <select
                    value={t.salutation}
                    onChange={(e) =>
                      updateTraveler(idx, "salutation", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="Mr">Mr</option>
                    <option value="Mrs">Mrs</option>
                    <option value="Ms">Ms</option>
                    <option value="Miss">Miss</option>
                    <option value="Mstr">Mstr</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Gender
                  </label>
                  <select
                    value={t.gender}
                    onChange={(e) => updateTraveler(idx, "gender", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Given Name (First Name)
                  </label>
                  <input
                    type="text"
                    value={t.givenName}
                    onChange={(e) =>
                      updateTraveler(idx, "givenName", e.target.value.toUpperCase())
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Surname (Last Name)
                  </label>
                  <input
                    type="text"
                    value={t.surName}
                    onChange={(e) =>
                      updateTraveler(idx, "surName", e.target.value.toUpperCase())
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    DOB (DD-MM-YYYY)
                  </label>
                  <input
                    type="text"
                    value={t.birthDate}
                    onChange={(e) =>
                      updateTraveler(idx, "birthDate", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Passport Number
                  </label>
                  <input
                    type="text"
                    value={t.documentNumber}
                    onChange={(e) =>
                      updateTraveler(idx, "documentNumber", e.target.value.toUpperCase())
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Passport Expiry (DD-MM-YYYY)
                  </label>
                  <input
                    type="text"
                    value={t.expiryDate}
                    onChange={(e) =>
                      updateTraveler(idx, "expiryDate", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Nationality (2-Letter)
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={t.nationality}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase();
                      updateTraveler(idx, "nationality", v);
                      updateTraveler(idx, "docIssueCountry", v);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono uppercase"
                  />
                </div>
              </div>

              {t.leadPax && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={t.email}
                      onChange={(e) => updateTraveler(idx, "email", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      Country Dial Code
                    </label>
                    <input
                      type="text"
                      value={t.telephoneCode}
                      onChange={(e) =>
                        updateTraveler(idx, "telephoneCode", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={t.phone}
                      onChange={(e) => updateTraveler(idx, "phone", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Bottom Navigation & Create PNR */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              ← Back to Add-Ons
            </button>
          ) : (
            <div />
          )}

          <div className="flex flex-wrap items-center gap-3">
            {instantTicketingSupported && (
              <label className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={instantIssue}
                  onChange={(e) => setInstantIssue(e.target.checked)}
                />
                <span>Instant Issue Ticket (issue: true)</span>
              </label>
            )}
            {!hasSealedToken && (
              <span className="text-xs font-semibold text-amber-700">
                Please Validate Fare in Step 2 first.
              </span>
            )}
            <button
              type="button"
              onClick={onCreatePnr}
              disabled={creatingPnr || !hasSealedToken}
              className="rounded-xl bg-linear-to-r from-blue-600 to-indigo-700 px-6 py-2.5 text-sm font-extrabold text-white shadow-md hover:from-blue-700 hover:to-indigo-800 disabled:opacity-50"
            >
              {creatingPnr
                ? "Creating Live PNR..."
                : instantIssue
                ? "Create PNR & Issue Ticket →"
                : "Create PNR (Confirm Booking) →"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MODE === "ticketing" (Step 5)
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            Step 5: E-Ticket Issuance, Reprice, Void &amp; Cancel PNR
          </h3>
          <p className="text-xs text-slate-500">
            Perform post-booking actions in the exact order required by your certification test case.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="Booking Ref ID (e.g. CLI_11300-101)"
            value={bookingRefId}
            onChange={(e) => setBookingRefId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono font-bold text-slate-900"
          />
          {pnrLocator && (
            <span className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-black text-white">
              PNR: {pnrLocator}
            </span>
          )}
        </div>
      </div>

      {/* Warning Banner for Itinerary Change */}
      {warningMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <span>
            <strong>Supplier Notice:</strong> {warningMsg}
          </span>
          {String(warningMsg).toLowerCase().includes("itinerary change") && (
            <button
              type="button"
              onClick={() => onRetrievePnr(true)}
              className="rounded-lg bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-700"
            >
              Confirm Schedule Update (Retrieve PNR)
            </button>
          )}
        </div>
      )}

      {/* Clear Guided Action Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <button
          type="button"
          onClick={() => onRetrievePnr(false)}
          disabled={!bookingRefId || busyAction !== null}
          className="flex flex-col items-start rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-left hover:bg-slate-100 disabled:opacity-50"
        >
          <span className="text-xs font-extrabold text-slate-900">
            {busyAction === "retrieve" ? "Retrieving PNR..." : "A. Retrieve / Refresh PNR"}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500">
            Sync latest PNR status, TTL &amp; ticket numbers
          </span>
        </button>

        <button
          type="button"
          onClick={onRepriceFlow}
          disabled={!bookingRefId || busyAction !== null}
          className="flex flex-col items-start rounded-xl border border-indigo-300 bg-indigo-50 p-3.5 text-left hover:bg-indigo-100 disabled:opacity-50"
        >
          <span className="text-xs font-extrabold text-indigo-900">
            {busyAction === "reprice" ? "Repricing PNR..." : "B. Reprice Booking (Test #2)"}
          </span>
          <span className="mt-0.5 text-[11px] text-indigo-700">
            Runs Reprice Validate → Update Fare → Retrieve PNR
          </span>
        </button>

        <button
          type="button"
          onClick={onIssueTicket}
          disabled={!bookingRefId || busyAction !== null}
          className="flex flex-col items-start rounded-xl bg-emerald-600 p-3.5 text-left text-white shadow hover:bg-emerald-700 disabled:opacity-50"
        >
          <span className="text-xs font-extrabold">
            {busyAction === "issue" ? "Issuing E-Ticket..." : "C. Issue E-Ticket (All Scenarios)"}
          </span>
          <span className="mt-0.5 text-[11px] text-emerald-100">
            Issues ticket via Credit Limit (paymentMode: 7)
          </span>
        </button>

        <button
          type="button"
          onClick={onVoidTicket}
          disabled={!bookingRefId || busyAction !== null}
          className="flex flex-col items-start rounded-xl bg-amber-600 p-3.5 text-left text-white shadow hover:bg-amber-700 disabled:opacity-50"
        >
          <span className="text-xs font-extrabold">
            {busyAction === "void" ? "Voiding Ticket..." : "D. Void Ticket (Test #1)"}
          </span>
          <span className="mt-0.5 text-[11px] text-amber-100">
            Voids issued 13-digit e-ticket within void window
          </span>
        </button>

        <button
          type="button"
          onClick={onCancelPnr}
          disabled={!bookingRefId || busyAction !== null}
          className="flex flex-col items-start rounded-xl bg-rose-600 p-3.5 text-left text-white shadow hover:bg-rose-700 disabled:opacity-50"
        >
          <span className="text-xs font-extrabold">
            {busyAction === "cancel" ? "Cancelling PNR..." : "E. Cancel PNR (Test #1)"}
          </span>
          <span className="mt-0.5 text-[11px] text-rose-100">
            Cancels reservation after voiding ticket
          </span>
        </button>

        <button
          type="button"
          onClick={onUpdatePassport}
          disabled={!bookingRefId || busyAction !== null}
          className="flex flex-col items-start rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-left hover:bg-slate-100 disabled:opacity-50"
        >
          <span className="text-xs font-extrabold text-slate-900">
            {busyAction === "passport" ? "Updating Passport..." : "F. Update Passport Info"}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500">
            Push edited passenger passport details to PNR
          </span>
        </button>
      </div>

      {/* Live PNR Status & E-Tickets Card */}
      {tripDetailRS && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md bg-slate-900 px-2.5 py-1 font-bold text-white">
                Booking Ref: {tripDetailRS.bookingRefId}
              </span>
              <span className="rounded-md bg-blue-100 px-2.5 py-1 font-bold text-blue-900">
                PNR: {tripDetailRS.pnr}
              </span>
              {uiData?.bookingStatus && (
                <span className="rounded-md bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900">
                  Status: {uiData.bookingStatus} ({uiData.bookingStatusName})
                </span>
              )}
              {uiData?.fare && (
                <span className="rounded-md bg-white border border-slate-200 px-2.5 py-1 font-extrabold text-slate-900">
                  Fare: {uiData.fare.currency} {uiData.fare.total}
                </span>
              )}
            </div>

            <div className="flex gap-2">
              {tripDetailRS.postBookingSeatMap && (
                <button
                  type="button"
                  onClick={onLoadPostBookSeatMap}
                  className="rounded-lg bg-sky-600 px-3 py-1 text-xs font-bold text-white"
                >
                  + Post-Book Seats
                </button>
              )}
              {tripDetailRS.postBookingBaggage && (
                <button
                  type="button"
                  onClick={onLoadPostBookBaggage}
                  className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white"
                >
                  + Post-Book Baggage
                </button>
              )}
            </div>
          </div>

          {extractedTickets.length > 0 && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
              <strong>Issued E-Ticket Numbers:</strong>{" "}
              <span className="font-mono font-black">
                {extractedTickets.join(", ")}
              </span>
            </div>
          )}

          {Array.isArray(tripDetailRS.supplierRemarks) &&
            tripDetailRS.supplierRemarks.length > 0 && (
              <div className="text-[11px] font-mono text-slate-600">
                Remarks: {tripDetailRS.supplierRemarks.join(" | ")}
              </div>
            )}
        </div>
      )}

      {onBack && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            ← Back to Passengers
          </button>
        </div>
      )}
    </div>
  );
}