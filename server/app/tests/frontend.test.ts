/**
 * CrowdPilot AI - Frontend Components & Pages Test Suite
 *
 * Mocks the React hook system to execute JSX rendering of React components
 * in pure Node without JSDOM or Vitest/Jest dependencies.
 */

import React from "react";
import { GateStatus, IncidentSeverity, IncidentStatus, StadiumState } from "../../../src/types/index.js";

// -----------------------------------------------------------------------------
// React Hooks Mocking Infrastructure
// -----------------------------------------------------------------------------
let mockStates: any[] = [];
let stateIndex = 0;

export function resetMockHooks() {
  mockStates = [];
  stateIndex = 0;
}

const mockUseState = <T>(initialValue?: T): [T | undefined, (val: any) => void] => {
  const currentIndex = stateIndex++;
  if (mockStates[currentIndex] === undefined) {
    mockStates[currentIndex] = initialValue;
  }
  const setter = (newValue: any) => {
    if (typeof newValue === "function") {
      mockStates[currentIndex] = newValue(mockStates[currentIndex]);
    } else {
      mockStates[currentIndex] = newValue;
    }
  };
  return [mockStates[currentIndex], setter];
};

const mockUseEffect = (cb: () => void | (() => void)) => {
  Promise.resolve().then(() => {
    try {
      const cleanup = cb();
      if (typeof cleanup === "function") cleanup();
    } catch (e) {
      // Catch mock-specific async errors safely
    }
  });
};

const mockUseRef = <T>(initialValue: T) => {
  return { current: initialValue };
};

const mockUseCallback = <T extends Function>(cb: T): T => {
  return cb;
};

// Set the React Current Dispatcher to bypass ES named export locks (React 19 internals.H)
const ReactInternals = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
ReactInternals.H = {
  useState: mockUseState,
  useEffect: mockUseEffect,
  useRef: mockUseRef,
  useCallback: mockUseCallback,
  useMemo: (cb: any) => cb(),
  useLayoutEffect: mockUseEffect,
  useContext: (ctx: any) => ctx._currentValue,
};

// Mock browser global environment properties used by components
Object.defineProperty(global, "navigator", {
  value: {
    clipboard: {
      writeText: async () => {}
    }
  },
  configurable: true,
  writable: true
});

// -----------------------------------------------------------------------------
// Import API client and inject mocks before pages are imported
// -----------------------------------------------------------------------------
import { stadiumApi } from "../../../src/services/api.js";

// Mock Data Seeds
const mockState: StadiumState = {
  gates: [
    {
      id: "Gate A",
      name: "North Gate",
      capacity: 10000,
      currentCrowd: 5000,
      queueTimeMinutes: 15,
      status: GateStatus.OPEN,
      location: { x: 50, y: 15 }
    }
  ],
  incidents: [
    {
      id: "inc-1",
      gateId: "Gate A",
      type: "Scanner Offline",
      severity: IncidentSeverity.LOW,
      description: "Test Turnstile Power Failure",
      reportedAt: new Date().toISOString(),
      status: IncidentStatus.ACTIVE
    }
  ],
  routes: [
    {
      id: "route-1",
      source: "North Metro Station",
      destination: "Main Concourse (North)",
      path: ["North Metro Station", "Gate A", "Main Concourse (North)"],
      blockedGates: ["Gate A"],
      baseDistanceMeters: 450
    }
  ],
  announcements: []
};

stadiumApi.getStadiumState = async () => ({ ...mockState });
stadiumApi.analyzeGate = async () => ({
  gate: mockState.gates[0],
  densityPercentage: 50,
  activeIncidents: mockState.incidents,
  congestionRisk: { riskLevel: "LOW" as const, reasoning: "Mocked analysis.", recommendations: [] }
});
stadiumApi.findRoute = async () => ({ recommendedRoute: mockState.routes[0], alternatives: [], explanation: "Mocked route explanation.", accessibilityNote: "Mocked accessibility guidance.", etaMinutes: 10 });
stadiumApi.askCopilot = async () => ({ answer: "Mocked copilot response.", detectedIssues: [], priorities: [] });
stadiumApi.generateAnnouncement = async () => ({ id: "mock-1", situation: "Mocked PA situation", createdAt: "", english: "Mocked EN", spanish: "Mocked ES", french: "Mocked FR", portuguese: "Mocked PT" });
stadiumApi.updateGateTelemetry = async () => mockState.gates[0];
stadiumApi.reportIncident = async () => mockState.incidents[0];
stadiumApi.resolveIncident = async () => ({ ...mockState.incidents[0], status: IncidentStatus.RESOLVED });
stadiumApi.resetState = async () => ({ success: true, message: "Reset" });

// -----------------------------------------------------------------------------
// Import Components & Pages
// -----------------------------------------------------------------------------
import { InteractiveMap } from "../../../src/components/InteractiveMap.js";
import { DecisionQueueList } from "../../../src/components/DecisionQueueList.js";
import { GateTelemetryForm } from "../../../src/components/GateTelemetryForm.js";
import { IncidentInputForm } from "../../../src/components/IncidentInputForm.js";
import { TelemetrySimulator } from "../../../src/components/TelemetrySimulator.js";

import { DashboardPage } from "../../../src/pages/DashboardPage.js";
import { AnalysisPage } from "../../../src/pages/AnalysisPage.js";
import { AnnouncementsPage } from "../../../src/pages/AnnouncementsPage.js";
import { CopilotPage } from "../../../src/pages/CopilotPage.js";
import { NavigationPage } from "../../../src/pages/NavigationPage.js";

// -----------------------------------------------------------------------------
// Test Runner
// -----------------------------------------------------------------------------
export async function runFrontendTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  const assert = (condition: boolean, message: string) => {
    if (condition) {
      console.log(`[PASS] [UI] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] [UI] ${message}`);
      failed++;
    }
  };

  console.log("====================================================");
  console.log("CrowdPilot UI - Running Component Rendering Test Suite");
  console.log("====================================================");

  try {
    // 1. InteractiveMap Component
    resetMockHooks();
    const mapElement = (InteractiveMap as any)({
      gates: mockState.gates,
      incidents: mockState.incidents,
      activeRoute: mockState.routes[0],
      selectedGateId: "Gate A",
      onGateSelect: () => {}
    });
    assert(mapElement !== null && typeof mapElement === "object", "InteractiveMap renders to JSX element");
    assert(mapElement.props?.id === "interactive-stadium-map", "InteractiveMap root has expected CSS id");

    // 2. DecisionQueueList Component (Empty State vs Active State)
    resetMockHooks();
    const emptyQueueElement = (DecisionQueueList as any)({
      incidents: [],
      onResolveIncident: () => {}
    });
    assert(emptyQueueElement !== null && typeof emptyQueueElement === "object", "DecisionQueueList renders empty queue state");

    const activeQueueElement = (DecisionQueueList as any)({
      incidents: mockState.incidents,
      onResolveIncident: () => {}
    });
    assert(activeQueueElement !== null && typeof activeQueueElement === "object", "DecisionQueueList renders active incidents queue state");

    // 3. GateTelemetryForm Component
    resetMockHooks();
    const telemetryFormElement = (GateTelemetryForm as any)({
      gates: mockState.gates,
      onUpdateGate: () => {}
    });
    assert(telemetryFormElement !== null && typeof telemetryFormElement === "object", "GateTelemetryForm renders to JSX element");
    assert(telemetryFormElement.type === "form", "GateTelemetryForm root element is form tag");

    // 4. IncidentInputForm Component
    resetMockHooks();
    const incidentFormElement = (IncidentInputForm as any)({
      gates: mockState.gates,
      onReportIncident: () => {}
    });
    assert(incidentFormElement !== null && typeof incidentFormElement === "object", "IncidentInputForm renders to JSX element");

    // 5. TelemetrySimulator Component
    resetMockHooks();
    const simulatorElement = (TelemetrySimulator as any)({
      gates: mockState.gates,
      incidents: mockState.incidents,
      onUpdateGate: () => {},
      onReportIncident: () => {},
      onResolveIncident: () => {},
      onReset: () => {}
    });
    assert(simulatorElement !== null && typeof simulatorElement === "object", "TelemetrySimulator renders to JSX element");

    // 6. DashboardPage Page
    resetMockHooks();
    const dashboardPageElement = (DashboardPage as any)({
      state: mockState,
      onUpdateGate: () => {},
      onReportIncident: () => {},
      onResolveIncident: () => {},
      onReset: () => {},
      onNavigateToTab: () => {},
      onSelectGateForAnalysis: () => {}
    });
    assert(dashboardPageElement !== null && typeof dashboardPageElement === "object", "DashboardPage renders to JSX element");

    // 7. AnalysisPage Page (Preselected vs Nominal)
    resetMockHooks();
    const analysisPageElement = (AnalysisPage as any)({
      state: mockState,
      preselectedGateId: "Gate A"
    });
    assert(analysisPageElement !== null && typeof analysisPageElement === "object", "AnalysisPage renders with preselected gate ID");

    // 8. AnnouncementsPage Page
    resetMockHooks();
    const announcementsPageElement = (AnnouncementsPage as any)({
      onNewAnnouncement: () => {}
    });
    assert(announcementsPageElement !== null && typeof announcementsPageElement === "object", "AnnouncementsPage renders to JSX element");

    // 9. CopilotPage Page
    resetMockHooks();
    const copilotPageElement = (CopilotPage as any)({});
    assert(copilotPageElement !== null && typeof copilotPageElement === "object", "CopilotPage renders to JSX element");

    // 10. NavigationPage Page
    resetMockHooks();
    const navigationPageElement = (NavigationPage as any)({
      state: mockState
    });
    assert(navigationPageElement !== null && typeof navigationPageElement === "object", "NavigationPage renders to JSX element");

  } catch (error) {
    console.error("Frontend UI tests crashed:", error);
    failed++;
  }

  return { passed, failed };
}

// Automatically trigger tests if run as main node script
if (global.process && process.argv[1] && process.argv[1].endsWith("frontend.test.ts")) {
  runFrontendTests()
    .then(({ failed }) => {
      if (failed > 0) process.exitCode = 1;
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
export default runFrontendTests;
