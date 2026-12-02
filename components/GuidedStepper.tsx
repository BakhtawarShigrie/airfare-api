"use client";

import React from "react";
import { CertificationScenario } from "@/lib/presets";

export type WizardStep = 1 | 2 | 3 | 4 | 5;

interface GuidedStepperProps {
  currentStep: WizardStep;
  setCurrentStep: (s: WizardStep) => void;
  hasOffers: boolean;
  hasSelectedOffer: boolean;
  hasValidatedFare: boolean;
  hasPnr: boolean;
  activeScenario: CertificationScenario | null;
}

const STEPS: Array<{
  num: WizardStep;
  title: string;
  subtitle: string;
}> = [
  { num: 1, title: "1. Search Flights", subtitle: "Route & Passengers" },
  { num: 2, title: "2. Flight & Brand", subtitle: "Pick Fare & Validate" },
  { num: 3, title: "3. Add-Ons", subtitle: "Seats, Meals & Bags" },
  { num: 4, title: "4. Passengers", subtitle: "Passport & Create PNR" },
  { num: 5, title: "5. E-Ticketing", subtitle: "Reprice, Issue, Void" },
];

export default function GuidedStepper({
  currentStep,
  setCurrentStep,
  hasOffers,
  hasSelectedOffer,
  hasValidatedFare,
  hasPnr,
  activeScenario,
}: GuidedStepperProps) {
  const isStepReady = (num: WizardStep) => {
    if (num === 1) return true;
    if (num === 2) return hasOffers || hasSelectedOffer;
    if (num === 3) return hasSelectedOffer;
    if (num === 4) return hasSelectedOffer;
    if (num === 5) return hasPnr || hasValidatedFare;
    return true;
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      {/* 5-Step Visual Bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STEPS.map((st) => {
          const active = currentStep === st.num;
          const completed = currentStep > st.num && isStepReady(st.num);
          return (
            <button
              key={st.num}
              type="button"
              onClick={() => setCurrentStep(st.num)}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                active
                  ? "border-blue-600 bg-blue-600 text-white shadow-md"
                  : completed
                  ? "border-emerald-300 bg-emerald-50/80 text-emerald-950 hover:bg-emerald-100"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-extrabold">{st.title}</span>
                {completed && (
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    ✓
                  </span>
                )}
              </div>
              <span
                className={`mt-0.5 text-[11px] ${
                  active ? "text-blue-100" : "text-slate-500"
                }`}
              >
                {st.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Certification Scenario Live Instructions */}
      {activeScenario && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950">
          <div>
            <span className="font-extrabold uppercase text-amber-800 mr-1.5">
              Active Test Checklist:
            </span>
            <span className="font-semibold">{activeScenario.remarks}</span>
          </div>
          <span className="rounded-md bg-amber-600 px-2.5 py-0.5 font-bold text-white">
            Supplier #{activeScenario.supplierCode} • Brand:{" "}
            {activeScenario.expectedBrandHint}
          </span>
        </div>
      )}
    </div>
  );
}