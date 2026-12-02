"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AgencyConfig,
  ApiLogEntry,
  AuthTokens,
  BaggageCatalogResponse,
  BrandOption,
  MealCatalogResponse,
  NormalizedFlightOffer,
  PnrResponseData,
  SearchCriteriaState,
  SeatMapCatalogResponse,
  SelectedBaggageItem,
  SelectedMealItem,
  SelectedSeatItem,
  TravelerFormItem,
  ValidateFareFlags,
} from "@/types/airfare";
import {
  CertificationScenario,
  DEFAULT_AGENCY_CONFIG,
  formatOffsetDateDDMMYYYY,
  SUPPLIER_PRESETS,
} from "@/lib/presets";
import {
  buildAncillaryCatalogPayload,
  buildCancelPnrPayload,
  buildCreatePnrPayload,
  buildFareRulePayload,
  buildGetBrandsPayload,
  buildIssueTicketPayload,
  buildPostBookUpdateAncillaryPayload,
  buildRepriceValidatePayload,
  buildRetrievePnrPayload,
  buildSearchPayload,
  buildUpdateFarePayload,
  buildUpdatePassportPayload,
  buildValidateAncillaryPayload,
  buildValidateFarePayload,
  buildVoidTicketPayload,
} from "@/lib/payloadBuilders";
import { buildDefaultTravelers } from "@/lib/travelers";
import {
  normalizeFlightResults,
  RawWsSearchMessage,
} from "@/lib/wsSearch";

export function useAirfareBooking() {
  const [config, setConfig] = useState<AgencyConfig>(DEFAULT_AGENCY_CONFIG);
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [envLoaded, setEnvLoaded] = useState(false);

  const [activeScenario, setActiveScenario] =
    useState<CertificationScenario | null>(null);

  const [criteria, setCriteria] = useState<SearchCriteriaState>({
    tripType: "R",
    command: "FlightSearchRQ",
    ondPairs: [
      { originLocation: "ISB", destinationLocation: "KHI", departureDate: "" },
      { originLocation: "KHI", destinationLocation: "ISB", departureDate: "" },
    ],
    paxQuantity: { adt: 1, chd: 0, inf: 0 },
    cabin: "Y",
    nonStop: false,
    maxStopQuantity: "All",
    preferredAirline: "",
    resultsCount: "50",
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCriteria((prev) => ({
        ...prev,
        ondPairs: prev.ondPairs.map((leg, i) => ({
          ...leg,
          departureDate: leg.departureDate || formatOffsetDateDDMMYYYY(20 + i * 5),
        })),
      }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const [customTravelers, setCustomTravelers] = useState<TravelerFormItem[]>([]);

  const travelers = useMemo(() => {
    const defaults = buildDefaultTravelers(criteria.paxQuantity);
    return defaults.map((def) => {
      const existing = customTravelers.find((t) => t.code === def.code);
      return existing
        ? { ...def, ...existing, paxType: def.paxType, code: def.code }
        : def;
    });
  }, [criteria.paxQuantity, customTravelers]);

  const handleSetTravelers: React.Dispatch<
    React.SetStateAction<TravelerFormItem[]>
  > = (updater) => {
    setCustomTravelers((prevCustom) => {
      const current = buildDefaultTravelers(criteria.paxQuantity).map((def) => {
        const found = prevCustom.find((t) => t.code === def.code);
        return found ? { ...def, ...found } : def;
      });
      return typeof updater === "function" ? updater(current) : updater;
    });
    setCustomDraftJson(null);
  };

  // Search & Offer States
  const [searching, setSearching] = useState(false);
  const [wsStatusText, setWsStatusText] = useState("");
  const [offers, setOffers] = useState<NormalizedFlightOffer[]>([]);
  const [selectedOffer, setSelectedOffer] =
    useState<NormalizedFlightOffer | null>(null);
  const [selectedBrandsByOnd, setSelectedBrandsByOnd] = useState<
    Record<number, BrandOption>
  >({});
  const [brandsContentSupSpec, setBrandsContentSupSpec] = useState<
    Record<string, unknown> | undefined
  >(undefined);
  const [fetchingBrands, setFetchingBrands] = useState(false);

  // Rules & Fare Validation States
  const [fetchingRules, setFetchingRules] = useState(false);
  const [fareRulesData, setFareRulesData] = useState<{
    miniRules: Array<Record<string, unknown>>;
    airFareRule: Array<Record<string, unknown>>;
  } | null>(null);
  const [validatingFare, setValidatingFare] = useState(false);
  const [validatedFare, setValidatedFare] = useState<{
    baseFare: string;
    tax: string;
    total: number;
    currency: string;
  } | null>(null);
  const [sealedToken, setSealedToken] = useState<string>("");
  const [latestSupplierSpecific, setLatestSupplierSpecific] = useState<
    Record<string, unknown>
  >({});
  const [validateFlags, setValidateFlags] = useState<ValidateFareFlags>({});

  // Ancillaries States
  const [baggageCatalog, setBaggageCatalog] =
    useState<BaggageCatalogResponse | null>(null);
  const [mealCatalog, setMealCatalog] = useState<MealCatalogResponse | null>(
    null
  );
  const [seatMapCatalog, setSeatMapCatalog] =
    useState<SeatMapCatalogResponse | null>(null);
  const [loadingAncType, setLoadingAncType] = useState<string | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<SelectedSeatItem[]>([]);
  const [selectedMeals, setSelectedMeals] = useState<SelectedMealItem[]>([]);
  const [selectedBaggage, setSelectedBaggage] = useState<SelectedBaggageItem[]>(
    []
  );
  const [validatingAncillaries, setValidatingAncillaries] = useState(false);
  const [isPostBookAncillaryMode, setIsPostBookAncillaryMode] = useState(false);
  const [savingPostBookAncillaries, setSavingPostBookAncillaries] =
    useState(false);

  // PNR & Ticketing States
  const [instantIssue, setInstantIssue] = useState(false);
  const [creatingPnr, setCreatingPnr] = useState(false);
  const [bookingRefId, setBookingRefId] = useState("");
  const [pnrLocator, setPnrLocator] = useState("");
  const [pnrResponse, setPnrResponse] = useState<PnrResponseData | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Logs & Live Draft States
  const [logs, setLogs] = useState<ApiLogEntry[]>([]);
  const [logsDrawerOpen, setLogsDrawerOpen] = useState(true);
  const [activeDraftStep, setActiveDraftStep] = useState<
    "search" | "validate" | "ancillary" | "book" | "pnr"
  >("search");
  const [customDraftJson, setCustomDraftJson] = useState<string | null>(null);

  const initialAuthDone = useRef(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  const appendLog = useCallback(
    (entry: Omit<ApiLogEntry, "id" | "timestamp">) => {
      const timestamp = new Date().toTimeString().split(" ")[0];
      setLogs((prev) => [
        ...prev,
        {
          ...entry,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp,
        },
      ]);
    },
    [setLogs]
  );


  const handleSignIn = useCallback(async (): Promise<AuthTokens | null> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "signin",
          authBaseUrl: config.authBaseUrl,
          clientId: config.clientId,
          username: config.username,
          password: config.password,
        }),
      });
      const result = await res.json();

      const extracted = result?.extractedTokens as
        | {
            idToken?: string;
            accessToken?: string;
            expiresIn?: number;
            agencyCode?: string;
          }
        | undefined;

      if (result?.publicEnv || extracted?.agencyCode) {
        setEnvLoaded(Boolean(result?.publicEnv?.hasEnvCredentials));
        setConfig((prev) => ({
          ...prev,
          authBaseUrl: result?.publicEnv?.authBaseUrl || prev.authBaseUrl,
          restBaseUrl: result?.publicEnv?.restBaseUrl || prev.restBaseUrl,
          wsUrl: result?.publicEnv?.wsUrl || prev.wsUrl,
          agencyCode: extracted?.agencyCode || prev.agencyCode,
        }));
      }

      appendLog({
        stepName: "Authenticate (Cognito)",
        protocol: "REST",
        endpoint:
          result?.endpoint || `${config.authBaseUrl}/client/user/signin/initiate`,
        status: result?.status ?? res.status,
        durationMs: result?.durationMs ?? 0,
        requestPayload: result?.requestPayload,
        responsePayload: result?.responsePayload,
      });

      const fallbackAuthRes = result?.responsePayload?.data?.authenticationResult;
      const finalIdToken = extracted?.idToken || fallbackAuthRes?.idToken || "";
      const finalAccessToken =
        extracted?.accessToken || fallbackAuthRes?.accessToken || "";

      if (finalIdToken) {
        const nextTokens: AuthTokens = {
          idToken: finalIdToken,
          accessToken: finalAccessToken,
          expiresIn: extracted?.expiresIn || fallbackAuthRes?.expiresIn || 3600,
          obtainedAt: Date.now(),
        };
        setTokens(nextTokens);
        setAuthError(null);
        return nextTokens;
      } else {
        setAuthError(
          result?.error ||
            result?.responsePayload?.message ||
            `HTTP ${result?.status ?? res.status}: Sign-in returned no idToken.`
        );
        return null;
      }
    } catch (e: unknown) {
      setAuthError(e instanceof Error ? e.message : "Sign-in request failed");
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, [appendLog, config]);

  useEffect(() => {
    if (initialAuthDone.current) return;
    initialAuthDone.current = true;
    const timer = window.setTimeout(() => {
      void handleSignIn();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [handleSignIn]);

  const handleRefreshToken = async () => {
    if (!tokens?.accessToken) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "refresh",
          authBaseUrl: config.authBaseUrl,
          clientId: config.clientId,
          accessToken: tokens.accessToken,
        }),
      });
      const result = await res.json();

      appendLog({
        stepName: "Refresh Token",
        protocol: "REST",
        endpoint:
          result?.endpoint ||
          `${config.authBaseUrl}/custom/user/token/get/accessToken`,
        status: result?.status ?? res.status,
        durationMs: result?.durationMs ?? 0,
        requestPayload: result?.requestPayload,
        responsePayload: result?.responsePayload,
      });

      const extracted = result?.extractedTokens as
        | { idToken?: string; accessToken?: string; expiresIn?: number }
        | undefined;
      const d = result?.responsePayload?.data;
      const newIdToken = extracted?.idToken || d?.id_token || "";

      if (newIdToken) {
        setTokens({
          idToken: newIdToken,
          accessToken:
            extracted?.accessToken || d?.access_token || tokens.accessToken,
          expiresIn: Number(extracted?.expiresIn || d?.expires_in || 3600),
          obtainedAt: Date.now(),
        });
      } else {
        setAuthError(
          result?.error ||
            result?.responsePayload?.message ||
            "Token refresh failed."
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  // Generic Proxy REST Caller
  const callAirRest = async (
    stepName: string,
    path: string,
    payload: unknown,
    requiresAuth = true
  ) => {
    let activeToken = tokens?.idToken || "";
    if (requiresAuth && !activeToken) {
      const fresh = await handleSignIn();
      activeToken = fresh?.idToken || "";
    }

    const targetUrl = `${config.restBaseUrl}${path}`;
    const headers: Record<string, string> = {};
    if (requiresAuth && activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }

    const res = await fetch("/api/proxy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUrl,
        method: "POST",
        headers,
        body: payload,
      }),
    });

    const result = await res.json();
    appendLog({
      stepName,
      protocol: "REST",
      endpoint: targetUrl,
      status: result.status ?? res.status,
      durationMs: result.durationMs ?? 0,
      requestPayload: payload,
      responsePayload: result.data,
    });
    return result;
  };

  const handleSelectScenario = (scenario: CertificationScenario) => {
    setActiveScenario(scenario);
    const preset = SUPPLIER_PRESETS.find(
      (s) => s.code === scenario.supplierCode
    );
    setConfig((prev) => ({
      ...prev,
      supplierCode: scenario.supplierCode,
      credentialId: preset ? preset.defaultCredId : prev.credentialId,
      officeId: preset ? preset.defaultOfficeId : prev.officeId,
    }));
    setCriteria((prev) => ({
      ...prev,
      tripType: scenario.tripType,
      command: "FlightSearchRQ",
      ondPairs: scenario.buildLegs(formatOffsetDateDDMMYYYY),
      paxQuantity: scenario.pax,
      preferredAirline: scenario.preferredAirline,
    }));
    setActiveDraftStep("search");
    setCustomDraftJson(null);
  };

  // 2. Progressive Live SSE + WebSocket Air Search
  const handleSearchFlights = async () => {
    let currentIdToken = tokens?.idToken || "";

    if (!currentIdToken) {
      setWsStatusText("Signing in via .env.local to obtain idToken...");
      const freshTokens = await handleSignIn();
      if (!freshTokens?.idToken) {
        setWsStatusText("");
        return;
      }
      currentIdToken = freshTokens.idToken;
    }

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setSearching(true);
    setOffers([]);
    setSelectedOffer(null);
    setSelectedBrandsByOnd({});
    setValidatedFare(null);
    setSealedToken("");
    setIsPostBookAncillaryMode(false);
    setWsStatusText("Opening live WebSocket stream to suppliers...");

    const payload = buildSearchPayload(config, criteria, currentIdToken);
    const startTs = Date.now();
    const collectedFrames: unknown[] = [];
    let resolvedEndpoint = config.wsUrl;
    let totalCardsCount = 0;

    try {
      const res = await fetch("/api/ws-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          wsUrl: config.wsUrl,
          idToken: currentIdToken,
          payload,
        }),
      });

      if (!res.body) {
        throw new Error("No streaming response body from /api/ws-search");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const rawEv of events) {
          const line = rawEv.trim();
          if (!line.startsWith("data: ")) continue;
          try {
            const evt = JSON.parse(line.slice(6)) as {
              type: "status" | "frame" | "done" | "error";
              message?: string;
              reason?: string;
              endpoint?: string;
              frame?: RawWsSearchMessage;
            };

            if (evt.endpoint) resolvedEndpoint = evt.endpoint;

            if (evt.type === "status" && evt.message) {
              setWsStatusText(evt.message);
            } else if (evt.type === "frame" && evt.frame) {
              collectedFrames.push(evt.frame);
              const batch = normalizeFlightResults(evt.frame, config);
              if (batch.length > 0) {
                totalCardsCount += batch.length;
                setOffers((prev) => [...prev, ...batch]);
              }
            } else if (evt.type === "done") {
              setWsStatusText(
                `${evt.reason || "Stream completed"} • ${totalCardsCount} offer(s) in ${
                  Date.now() - startTs
                }ms`
              );
            } else if (evt.type === "error") {
              setWsStatusText(`WS Error: ${evt.message || "Stream failed"}`);
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }

      appendLog({
        stepName: `Air Search (${criteria.command})`,
        protocol: "WS",
        endpoint: resolvedEndpoint,
        status: totalCardsCount > 0 ? "200 WS" : "200 WS (0 Offers)",
        durationMs: Date.now() - startTs,
        requestPayload: payload,
        responsePayload:
          collectedFrames.length === 1
            ? collectedFrames[0]
            : collectedFrames.length > 1
            ? collectedFrames
            : { message: "No WebSocket frames received" },
      });
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setWsStatusText(err instanceof Error ? err.message : "WS search failed");
      }
    } finally {
      setSearching(false);
    }
  };

  const handleSelectOffer = (offer: NormalizedFlightOffer) => {
    setSelectedOffer(offer);
    setSelectedBrandsByOnd({});
    setBrandsContentSupSpec(undefined);
    setValidatedFare(null);
    setSealedToken("");
    setBaggageCatalog(null);
    setMealCatalog(null);
    setSeatMapCatalog(null);
    setSelectedSeats([]);
    setSelectedMeals([]);
    setSelectedBaggage([]);
    setIsPostBookAncillaryMode(false);
    setLatestSupplierSpecific({
      ...offer.contentSupplierSpecific,
      ...offer.flightSupplierSpecific,
    });
    setActiveDraftStep("validate");
    setCustomDraftJson(null);
  };

  const handleFetchSeparateBrands = async (offer: NormalizedFlightOffer) => {
    setFetchingBrands(true);
    try {
      const payload = buildGetBrandsPayload(
        config,
        offer,
        criteria.paxQuantity,
        criteria.tripType,
        false
      );
      const res = await callAirRest("Get Brands", "/api/air/getBrands", payload);
      const content = res?.data?.response?.content;
      const brands: BrandOption[] = content?.brandResponse?.brands || [];
      const matrix = content?.brandResponse?.combinationMatrix;
      if (content?.supplierSpecific) {
        setBrandsContentSupSpec(content.supplierSpecific);
        setLatestSupplierSpecific(content.supplierSpecific);
      }
      if (brands.length > 0) {
        const updated: NormalizedFlightOffer = {
          ...offer,
          brands,
          combinationMatrix: matrix || offer.combinationMatrix,
        };
        setSelectedOffer(updated);
        setOffers((prev) => prev.map((o) => (o.id === offer.id ? updated : o)));
      }
    } finally {
      setFetchingBrands(false);
    }
  };

  const computedOfferTotal = useMemo(() => {
    if (!selectedOffer) return 0;
    const brandVals = Object.values(selectedBrandsByOnd);
    if (brandVals.length === 0) return selectedOffer.total;
    if (selectedOffer.combinedBrandFare) {
      const sorted = [...brandVals].sort(
        (a, b) => Number(a.ondID) - Number(b.ondID)
      );
      return Number(sorted[sorted.length - 1].total || selectedOffer.total);
    }
    const ond0Brand = selectedBrandsByOnd[0];
    if (
      selectedOffer.ondPairs.length > 1 &&
      ond0Brand &&
      Number(ond0Brand.total) === 0
    ) {
      const sorted = [...brandVals].sort(
        (a, b) => Number(a.ondID) - Number(b.ondID)
      );
      return Number(sorted[sorted.length - 1].total || selectedOffer.total);
    }
    return brandVals.reduce((acc, b) => acc + Number(b.total || 0), 0);
  }, [selectedOffer, selectedBrandsByOnd]);

  const handleValidateSelectedOffer = async () => {
    if (!selectedOffer) return;
    setValidatingFare(true);
    try {
      const payload = buildValidateFarePayload(
        config,
        selectedOffer,
        criteria.paxQuantity,
        criteria.tripType,
        selectedBrandsByOnd,
        brandsContentSupSpec,
        computedOfferTotal
      );
      const res = await callAirRest("Validate Fare", "/api/air/validate", payload);
      const content = res?.data?.response?.content;
      const vRes = content?.validateFareResponse as
        | (ValidateFareFlags & {
            sealed?: string;
            fare?: {
              baseFare?: string;
              tax?: string;
              total?: number;
              currency?: string;
            };
          })
        | undefined;
      if (content?.supplierSpecific) {
        setLatestSupplierSpecific(content.supplierSpecific);
      }
      if (vRes?.sealed) {
        setSealedToken(vRes.sealed);
        setValidateFlags(vRes);
        setInstantIssue(Boolean(vRes.instantTicketing));
        setValidatedFare({
          baseFare: String(vRes.fare?.baseFare || selectedOffer.baseFare),
          tax: String(vRes.fare?.tax || selectedOffer.tax),
          total: Number(vRes.fare?.total || computedOfferTotal),
          currency: vRes.fare?.currency || selectedOffer.currency,
        });
        setActiveDraftStep("book");
        setCustomDraftJson(null);
      }
    } finally {
      setValidatingFare(false);
    }
  };

  const handleFetchFareRules = async (offer: NormalizedFlightOffer) => {
    setFetchingRules(true);
    try {
      const payload = buildFareRulePayload(
        config,
        offer,
        criteria.paxQuantity,
        criteria.tripType,
        selectedBrandsByOnd,
        latestSupplierSpecific
      );
      const res = await callAirRest("Fare Rules", "/api/air/farerule", payload);
      const fr = res?.data?.response?.content?.fareRuleResponse;
      if (fr) {
        setFareRulesData({
          miniRules: fr.miniRules || [],
          airFareRule: fr.airFareRule || [],
        });
      }
    } finally {
      setFetchingRules(false);
    }
  };

  const handleFetchAncillary = async (
    type: "baggage" | "meal" | "seat",
    mode: "pre" | "post" = "pre"
  ) => {
    if (!selectedOffer) return;
    setLoadingAncType(type);
    setIsPostBookAncillaryMode(mode === "post");
    try {
      const endpointMap = {
        baggage: "/api/air/getBaggage",
        meal: "/api/air/getMeal",
        seat: "/api/air/getSeatMap",
      };
      const payload = buildAncillaryCatalogPayload(
        type,
        mode,
        config,
        selectedOffer,
        criteria.paxQuantity,
        selectedBrandsByOnd,
        latestSupplierSpecific,
        travelers,
        Boolean(validateFlags?.ancillaryTravelerInfoRequired),
        mode === "post" ? bookingRefId : undefined
      );
      const res = await callAirRest(
        `Get ${type.toUpperCase()} (${mode === "post" ? "Post-Book" : "Pre-Book"})`,
        endpointMap[type],
        payload
      );
      const content = res?.data?.response?.content;
      if (content?.supplierSpecific) {
        setLatestSupplierSpecific(content.supplierSpecific);
      }
      if (type === "baggage")
        setBaggageCatalog(res?.data as BaggageCatalogResponse);
      if (type === "meal") setMealCatalog(res?.data as MealCatalogResponse);
      if (type === "seat")
        setSeatMapCatalog(res?.data as SeatMapCatalogResponse);
      setActiveDraftStep("ancillary");
      setCustomDraftJson(null);
    } finally {
      setLoadingAncType(null);
    }
  };

  const handleValidateAncillaries = async () => {
    if (!selectedOffer) return;
    setValidatingAncillaries(true);
    try {
      const payload = buildValidateAncillaryPayload(
        config,
        selectedOffer,
        criteria.paxQuantity,
        criteria.tripType,
        selectedBrandsByOnd,
        latestSupplierSpecific,
        travelers,
        selectedSeats,
        selectedMeals,
        selectedBaggage
      );
      const res = await callAirRest(
        "Validate Ancillary",
        "/api/air/validateAncillary",
        payload
      );
      const content = res?.data?.response?.content;
      const vaRes = content?.validateAncillaryFareResponse;
      if (content?.supplierSpecific) {
        setLatestSupplierSpecific(content.supplierSpecific);
      }
      if (vaRes?.sealed) {
        setSealedToken(vaRes.sealed);
        if (vaRes.fare) {
          setValidatedFare({
            baseFare: String(vaRes.fare.baseFare),
            tax: String(vaRes.fare.tax),
            total: Number(vaRes.fare.total),
            currency: vaRes.fare.currency,
          });
        }
        setActiveDraftStep("book");
        setCustomDraftJson(null);
      }
    } finally {
      setValidatingAncillaries(false);
    }
  };

  const handleSavePostBookAncillaries = async () => {
    if (!bookingRefId) return;
    setSavingPostBookAncillaries(true);
    try {
      const payload = buildPostBookUpdateAncillaryPayload(
        config,
        bookingRefId,
        selectedOffer?.supplierCode || config.supplierCode,
        latestSupplierSpecific,
        travelers,
        selectedSeats,
        selectedBaggage,
        selectedOffer
      );
      await callAirRest(
        "Update Ancillary (Post-Book)",
        "/api/air/updateAncillary",
        payload
      );
      await handleRetrievePnr(false);
    } finally {
      setSavingPostBookAncillaries(false);
    }
  };

  const handleRetrievePnr = async (
    confirmScheduleChange = false,
    overrideRefId?: string,
    overrideSupSpec?: Record<string, unknown>
  ) => {
    const ref = overrideRefId || bookingRefId;
    if (!ref) return;
    setBusyAction("retrieve");
    try {
      const sealedForSched =
        pnrResponse?.response?.content?.tripDetailRS?.sealed;
      const payload = buildRetrievePnrPayload(
        config,
        ref,
        selectedOffer?.supplierCode || config.supplierCode,
        overrideSupSpec || latestSupplierSpecific,
        confirmScheduleChange,
        sealedForSched,
        selectedOffer
      );
      const res = await callAirRest("Retrieve PNR", "/api/air/retrievePNR", payload);
      const typedData = res?.data as PnrResponseData;
      setPnrResponse(typedData);
      const content = typedData?.response?.content;
      if (content?.supplierSpecific) {
        setLatestSupplierSpecific(content.supplierSpecific);
      }
      const td = content?.tripDetailRS;
      if (td?.pnr) setPnrLocator(td.pnr);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreatePnr = async () => {
    if (!selectedOffer || !sealedToken || !validatedFare) return;
    setCreatingPnr(true);
    try {
      const payload = buildCreatePnrPayload({
        config,
        offer: selectedOffer,
        pax: criteria.paxQuantity,
        tripType: criteria.tripType,
        sealedToken,
        validatedFare,
        latestSupplierSpecific,
        travelers,
        seats: selectedSeats,
        meals: selectedMeals,
        baggage: selectedBaggage,
        fareRules: fareRulesData?.airFareRule,
        instantIssue,
        dealCode: validateFlags?.dealCode || selectedOffer.dealCode,
      });
      const res = await callAirRest("Create PNR (Book)", "/api/air/book", payload);
      const content = res?.data?.response?.content;
      const bookRS = content?.bookFlightRS || content?.bookFlightResult;
      if (content?.supplierSpecific) {
        setLatestSupplierSpecific(content.supplierSpecific);
      }
      if (bookRS?.bookingRefId) {
        setBookingRefId(bookRS.bookingRefId);
        setPnrLocator(bookRS.pnr || "");
        setActiveDraftStep("pnr");
        setCustomDraftJson(null);
        await handleRetrievePnr(
          false,
          bookRS.bookingRefId,
          content?.supplierSpecific
        );
      }
    } finally {
      setCreatingPnr(false);
    }
  };

  const handleUpdatePassport = async () => {
    if (!bookingRefId) return;
    setBusyAction("passport");
    try {
      const payload = buildUpdatePassportPayload(
        config,
        bookingRefId,
        selectedOffer?.supplierCode || config.supplierCode,
        latestSupplierSpecific,
        travelers,
        selectedOffer
      );
      await callAirRest("Update Passport", "/api/air/updatePassport", payload);
      await handleRetrievePnr(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRepriceFlow = async () => {
    if (!bookingRefId || !selectedOffer) return;
    setBusyAction("reprice");
    try {
      const td = pnrResponse?.response?.content?.tripDetailRS;
      const useBrandReprice = Boolean(td?.brandReprice);
      let supSpecForValidate = latestSupplierSpecific;

      if (useBrandReprice) {
        const brandReq = buildGetBrandsPayload(
          config,
          selectedOffer,
          criteria.paxQuantity,
          criteria.tripType,
          true,
          latestSupplierSpecific
        );
        const brandRes = await callAirRest(
          "Get Brands (Reprice)",
          "/api/air/getBrands",
          brandReq
        );
        if (brandRes?.data?.response?.content?.supplierSpecific) {
          supSpecForValidate = brandRes.data.response.content.supplierSpecific;
        }
      }

      const repValPayload = buildRepriceValidatePayload(
        config,
        bookingRefId,
        selectedOffer.supplierCode || config.supplierCode,
        useBrandReprice,
        criteria.paxQuantity,
        criteria.tripType,
        selectedOffer,
        selectedBrandsByOnd,
        supSpecForValidate
      );
      const repValRes = await callAirRest(
        "Reprice Flight Validate",
        "/api/air/repriceFlightValidate",
        repValPayload
      );
      const repContent = repValRes?.data?.response?.content;
      const repSealed = repContent?.repriceFlightValidateResponse?.sealed;
      const repSupSpec = repContent?.supplierSpecific || supSpecForValidate;

      if (repSealed) {
        const updateFarePayload = buildUpdateFarePayload(
          config,
          bookingRefId,
          selectedOffer.supplierCode || config.supplierCode,
          useBrandReprice,
          repSealed,
          repSupSpec,
          selectedOffer
        );
        await callAirRest(
          "Update Fare (Reprice)",
          "/api/air/updateFare",
          updateFarePayload
        );
        await handleRetrievePnr(false);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleIssueTicket = async () => {
    if (!bookingRefId) return;
    setBusyAction("issue");
    try {
      const payload = buildIssueTicketPayload(
        config,
        bookingRefId,
        selectedOffer?.supplierCode || config.supplierCode,
        latestSupplierSpecific,
        selectedOffer
      );
      await callAirRest("Issue Ticket", "/api/air/issueTicket", payload);
      await handleRetrievePnr(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleVoidTicket = async () => {
    if (!bookingRefId) return;
    setBusyAction("void");
    try {
      const uiData =
        pnrResponse?.response?.content?.tripDetailRS?.tripDetailsUiData
          ?.response;
      const docs: string[] = [];
      (uiData?.travelerInfo || []).forEach((t) => {
        (t.eTickets || []).forEach((et) => {
          if (et.eTicketNumber) docs.push(et.eTicketNumber);
        });
      });
      const payload = buildVoidTicketPayload(
        config,
        bookingRefId,
        docs.length > 0 ? docs : ["0000000000000"],
        selectedOffer?.supplierCode || config.supplierCode,
        latestSupplierSpecific,
        selectedOffer
      );
      await callAirRest("Void Ticket", "/api/air/void", payload);
      await handleRetrievePnr(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelPnr = async () => {
    if (!bookingRefId) return;
    setBusyAction("cancel");
    try {
      const payload = buildCancelPnrPayload(
        config,
        bookingRefId,
        selectedOffer?.supplierCode || config.supplierCode,
        latestSupplierSpecific,
        selectedOffer
      );
      await callAirRest("Cancel PNR", "/api/air/cancel", payload);
      await handleRetrievePnr(false);
    } finally {
      setBusyAction(null);
    }
  };

  const liveDraftInfo = useMemo(() => {
    if (activeDraftStep === "validate" && selectedOffer) {
      return {
        title: "Draft: FlightValidateRQ",
        endpoint: `${config.restBaseUrl}/api/air/validate`,
        path: "/api/air/validate",
        obj: buildValidateFarePayload(
          config,
          selectedOffer,
          criteria.paxQuantity,
          criteria.tripType,
          selectedBrandsByOnd,
          brandsContentSupSpec,
          computedOfferTotal
        ),
      };
    }
    if (activeDraftStep === "ancillary" && selectedOffer) {
      if (isPostBookAncillaryMode && bookingRefId) {
        return {
          title: "Draft: FlightUpdateAncillaryRQ (Post-Book)",
          endpoint: `${config.restBaseUrl}/api/air/updateAncillary`,
          path: "/api/air/updateAncillary",
          obj: buildPostBookUpdateAncillaryPayload(
            config,
            bookingRefId,
            selectedOffer.supplierCode || config.supplierCode,
            latestSupplierSpecific,
            travelers,
            selectedSeats,
            selectedBaggage,
            selectedOffer
          ),
        };
      }
      return {
        title: "Draft: FlightValidateAncillaryRQ",
        endpoint: `${config.restBaseUrl}/api/air/validateAncillary`,
        path: "/api/air/validateAncillary",
        obj: buildValidateAncillaryPayload(
          config,
          selectedOffer,
          criteria.paxQuantity,
          criteria.tripType,
          selectedBrandsByOnd,
          latestSupplierSpecific,
          travelers,
          selectedSeats,
          selectedMeals,
          selectedBaggage
        ),
      };
    }
    if (activeDraftStep === "book" && selectedOffer) {
      return {
        title: "Draft: FlightBookRQ (Live Sync)",
        endpoint: `${config.restBaseUrl}/api/air/book`,
        path: "/api/air/book",
        obj: buildCreatePnrPayload({
          config,
          offer: selectedOffer,
          pax: criteria.paxQuantity,
          tripType: criteria.tripType,
          sealedToken: sealedToken || "{{sealedToken}}",
          validatedFare: validatedFare || {
            baseFare: selectedOffer.baseFare,
            tax: selectedOffer.tax,
            total: computedOfferTotal,
            currency: selectedOffer.currency,
          },
          latestSupplierSpecific,
          travelers,
          seats: selectedSeats,
          meals: selectedMeals,
          baggage: selectedBaggage,
          fareRules: fareRulesData?.airFareRule,
          instantIssue,
        }),
      };
    }
    if (activeDraftStep === "pnr" && bookingRefId) {
      return {
        title: "Draft: FlightRetrieveBookingRQ",
        endpoint: `${config.restBaseUrl}/api/air/retrievePNR`,
        path: "/api/air/retrievePNR",
        obj: buildRetrievePnrPayload(
          config,
          bookingRefId,
          selectedOffer?.supplierCode || config.supplierCode,
          latestSupplierSpecific,
          false,
          undefined,
          selectedOffer
        ),
      };
    }
    return {
      title: `Draft: ${criteria.command} (WebSocket)`,
      endpoint: config.wsUrl,
      path: "",
      obj: buildSearchPayload(
        config,
        criteria,
        tokens?.idToken || "{{IdToken}}"
      ),
    };
  }, [
    activeDraftStep,
    config,
    criteria,
    tokens,
    selectedOffer,
    selectedBrandsByOnd,
    brandsContentSupSpec,
    computedOfferTotal,
    isPostBookAncillaryMode,
    latestSupplierSpecific,
    travelers,
    selectedSeats,
    selectedMeals,
    selectedBaggage,
    sealedToken,
    validatedFare,
    fareRulesData,
    instantIssue,
    bookingRefId,
  ]);

  const effectiveDraftJson =
    customDraftJson !== null
      ? customDraftJson
      : JSON.stringify(liveDraftInfo.obj, null, 2);

  const handleExecuteCustomDraft = async () => {
    try {
      const parsed = JSON.parse(effectiveDraftJson);
      if (liveDraftInfo.path) {
        await callAirRest(
          `Custom ${liveDraftInfo.title}`,
          liveDraftInfo.path,
          parsed
        );
      } else {
        await handleSearchFlights();
      }
    } catch {
      alert("Invalid JSON syntax in draft editor.");
    }
  };

  return {
    config,
    setConfig,
    tokens,
    authLoading,
    authError,
    envLoaded,
    activeScenario,
    criteria,
    setCriteria,
    travelers,
    handleSetTravelers,
    searching,
    wsStatusText,
    offers,
    selectedOffer,
    selectedBrandsByOnd,
    setSelectedBrandsByOnd,
    fetchingBrands,
    fetchingRules,
    fareRulesData,
    validatingFare,
    validatedFare,
    sealedToken,
    validateFlags,
    baggageCatalog,
    mealCatalog,
    seatMapCatalog,
    loadingAncType,
    selectedSeats,
    setSelectedSeats,
    selectedMeals,
    setSelectedMeals,
    selectedBaggage,
    setSelectedBaggage,
    validatingAncillaries,
    isPostBookAncillaryMode,
    savingPostBookAncillaries,
    instantIssue,
    setInstantIssue,
    creatingPnr,
    bookingRefId,
    setBookingRefId,
    pnrLocator,
    pnrResponse,
    busyAction,
    logs,
    setLogs,
    logsDrawerOpen,
    setLogsDrawerOpen,
    liveDraftInfo,
    effectiveDraftJson,
    setCustomDraftJson,
    handleSignIn,
    handleRefreshToken,
    handleSelectScenario,
    handleSearchFlights,
    handleSelectOffer,
    handleFetchSeparateBrands,
    handleValidateSelectedOffer,
    handleFetchFareRules,
    handleFetchAncillary,
    handleValidateAncillaries,
    handleSavePostBookAncillaries,
    handleCreatePnr,
    handleRetrievePnr,
    handleUpdatePassport,
    handleRepriceFlow,
    handleIssueTicket,
    handleVoidTicket,
    handleCancelPnr,
    handleExecuteCustomDraft,
  };
}