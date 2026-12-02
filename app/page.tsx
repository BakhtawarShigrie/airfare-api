"use client";

import React, { useState } from "react";
import { useAirfareBooking } from "@/hooks/useAirfareBooking";
import AuthAndConfigBar from "@/components/AuthAndConfigBar";
import GuidedStepper, { WizardStep } from "@/components/GuidedStepper";
import FlightSearchSection from "@/components/FlightSearchSection";
import AncillarySelector from "@/components/AncillarySelector";
import BookingAndPnrDesk from "@/components/BookingAndPnrDesk";
import LiveLogsSidebar from "@/components/LiveLogsSidebar";

export default function AirfareMastersBookingPage() {
  const b = useAirfareBooking();
  const [step, setStep] = useState<WizardStep>(1);

  return (
    <div className="min-h-screen flex flex-col">
      <AuthAndConfigBar
        config={b.config}
        setConfig={b.setConfig}
        tokens={b.tokens}
        onSignIn={async () => {
          await b.handleSignIn();
        }}
        onRefreshToken={b.handleRefreshToken}
        authLoading={b.authLoading}
        authError={b.authError}
        envLoaded={b.envLoaded}
        activeScenarioId={b.activeScenario?.id ?? null}
        onSelectScenario={(sc) => {
          b.handleSelectScenario(sc);
          setStep(1);
        }}
        logsDrawerOpen={b.logsDrawerOpen}
        setLogsDrawerOpen={b.setLogsDrawerOpen}
        logsCount={b.logs.length}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6">
        <div
          className={`grid grid-cols-1 gap-6 ${
            b.logsDrawerOpen ? "xl:grid-cols-12" : ""
          }`}
        >
          <div
            className={
              b.logsDrawerOpen ? "xl:col-span-8 space-y-5" : "space-y-5"
            }
          >
            {/* 5-Step Visual Progress Navigation */}
            <GuidedStepper
              currentStep={step}
              setCurrentStep={setStep}
              hasOffers={b.offers.length > 0}
              hasSelectedOffer={Boolean(b.selectedOffer)}
              hasValidatedFare={Boolean(b.sealedToken)}
              hasPnr={Boolean(b.bookingRefId)}
              activeScenario={b.activeScenario}
            />

            {/* STEP 1 & STEP 2: Flight Search + Branded Fares + Validate Fare */}
            {(step === 1 || step === 2) && (
              <div className="space-y-4">
                <FlightSearchSection
                  criteria={b.criteria}
                  setCriteria={b.setCriteria}
                  activeScenario={b.activeScenario}
                  onSearch={async () => {
                    await b.handleSearchFlights();
                    setStep(2);
                  }}
                  searching={b.searching}
                  wsStatusText={b.wsStatusText}
                  offers={b.offers}
                  selectedOffer={b.selectedOffer}
                  onSelectOffer={(offer) => {
                    b.handleSelectOffer(offer);
                    setStep(2);
                  }}
                  selectedBrandsByOnd={b.selectedBrandsByOnd}
                  onSelectBrandForOnd={(ondID, brand) => {
                    b.setSelectedBrandsByOnd((prev) => ({
                      ...prev,
                      [ondID]: brand,
                    }));
                    b.setCustomDraftJson(null);
                  }}
                  onFetchSeparateBrands={b.handleFetchSeparateBrands}
                  fetchingBrands={b.fetchingBrands}
                  onFetchFareRules={b.handleFetchFareRules}
                  fetchingRules={b.fetchingRules}
                  fareRulesData={b.fareRulesData}
                  onValidateSelectedOffer={async () => {
                    await b.handleValidateSelectedOffer();
                    setStep(3);
                  }}
                  validatingFare={b.validatingFare}
                />

                {b.sealedToken && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-blue-700"
                    >
                      Proceed to Step 3 (Seats, Meals &amp; Baggage) →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: Pre-Booking & Post-Booking Ancillaries */}
            {step === 3 && (
              <div className="space-y-4">
                {b.selectedOffer ? (
                  <AncillarySelector
                    offer={b.selectedOffer}
                    travelers={b.travelers}
                    flags={b.validateFlags}
                    baggageCatalog={b.baggageCatalog}
                    mealCatalog={b.mealCatalog}
                    seatMapCatalog={b.seatMapCatalog}
                    onFetchBaggage={() => b.handleFetchAncillary("baggage", "pre")}
                    onFetchMeal={() => b.handleFetchAncillary("meal", "pre")}
                    onFetchSeatMap={() => b.handleFetchAncillary("seat", "pre")}
                    loadingType={b.loadingAncType}
                    selectedSeats={b.selectedSeats}
                    setSelectedSeats={b.setSelectedSeats}
                    selectedMeals={b.selectedMeals}
                    setSelectedMeals={b.setSelectedMeals}
                    selectedBaggage={b.selectedBaggage}
                    setSelectedBaggage={b.setSelectedBaggage}
                    onValidateAncillaries={async () => {
                      await b.handleValidateAncillaries();
                      setStep(4);
                    }}
                    validatingAncillaries={b.validatingAncillaries}
                    isPostBookMode={b.isPostBookAncillaryMode}
                    onSavePostBookAncillaries={async () => {
                      await b.handleSavePostBookAncillaries();
                      setStep(5);
                    }}
                    savingPostBookAncillaries={b.savingPostBookAncillaries}
                  />
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-600">
                    Please select and validate a flight in Step 2 first.
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    ← Back to Flight &amp; Brand
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-blue-700"
                  >
                    Continue to Step 4 (Passenger Details) →
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Passenger & Passport Details + Create PNR */}
            {step === 4 && (
              <BookingAndPnrDesk
                mode="passengers"
                onBack={() => setStep(3)}
                travelers={b.travelers}
                setTravelers={b.handleSetTravelers}
                validatedFare={b.validatedFare}
                instantTicketingSupported={Boolean(
                  b.validateFlags?.instantTicketing
                )}
                instantIssue={b.instantIssue}
                setInstantIssue={b.setInstantIssue}
                onCreatePnr={async () => {
                  await b.handleCreatePnr();
                  setStep(5);
                }}
                creatingPnr={b.creatingPnr}
                hasSealedToken={Boolean(b.sealedToken)}
                bookingRefId={b.bookingRefId}
                setBookingRefId={b.setBookingRefId}
                pnrLocator={b.pnrLocator}
                pnrResponse={b.pnrResponse}
                onRetrievePnr={(confirm) => b.handleRetrievePnr(confirm)}
                onUpdatePassport={b.handleUpdatePassport}
                onRepriceFlow={b.handleRepriceFlow}
                onIssueTicket={b.handleIssueTicket}
                onVoidTicket={b.handleVoidTicket}
                onCancelPnr={b.handleCancelPnr}
                onLoadPostBookSeatMap={async () => {
                  await b.handleFetchAncillary("seat", "post");
                  setStep(3);
                }}
                onLoadPostBookBaggage={async () => {
                  await b.handleFetchAncillary("baggage", "post");
                  setStep(3);
                }}
                busyAction={b.busyAction}
              />
            )}

            {/* STEP 5: E-Ticket Issuance, Reprice, Void & Cancel */}
            {step === 5 && (
              <BookingAndPnrDesk
                mode="ticketing"
                onBack={() => setStep(4)}
                travelers={b.travelers}
                setTravelers={b.handleSetTravelers}
                validatedFare={b.validatedFare}
                instantTicketingSupported={Boolean(
                  b.validateFlags?.instantTicketing
                )}
                instantIssue={b.instantIssue}
                setInstantIssue={b.setInstantIssue}
                onCreatePnr={async () => {
                  await b.handleCreatePnr();
                  setStep(5);
                }}
                creatingPnr={b.creatingPnr}
                hasSealedToken={Boolean(b.sealedToken)}
                bookingRefId={b.bookingRefId}
                setBookingRefId={b.setBookingRefId}
                pnrLocator={b.pnrLocator}
                pnrResponse={b.pnrResponse}
                onRetrievePnr={(confirm) => b.handleRetrievePnr(confirm)}
                onUpdatePassport={b.handleUpdatePassport}
                onRepriceFlow={b.handleRepriceFlow}
                onIssueTicket={b.handleIssueTicket}
                onVoidTicket={b.handleVoidTicket}
                onCancelPnr={b.handleCancelPnr}
                onLoadPostBookSeatMap={async () => {
                  await b.handleFetchAncillary("seat", "post");
                  setStep(3);
                }}
                onLoadPostBookBaggage={async () => {
                  await b.handleFetchAncillary("baggage", "post");
                  setStep(3);
                }}
                busyAction={b.busyAction}
              />
            )}
          </div>

          {b.logsDrawerOpen && (
            <div className="xl:col-span-4">
              <LiveLogsSidebar
                logs={b.logs}
                onClearLogs={() => b.setLogs([])}
                draftTitle={b.liveDraftInfo.title}
                draftEndpoint={b.liveDraftInfo.endpoint}
                draftJson={b.effectiveDraftJson}
                onDraftJsonChange={(v) => b.setCustomDraftJson(v)}
                onExecuteCustomDraft={b.handleExecuteCustomDraft}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}