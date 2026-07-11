import { Gate, GateStatus, Incident, IncidentSeverity, IncidentStatus, Route, Announcement, StadiumState } from "../models/stadium.js";

// FIFA World Cup 2026 Stadium Initial Seeds
const INITIAL_GATES: Gate[] = [
  {
    id: "Gate A",
    name: "North Gate (Main Metro Link)",
    capacity: 20000,
    currentCrowd: 16500,
    queueTimeMinutes: 42,
    status: GateStatus.OPEN,
    location: { x: 50, y: 15 }
  },
  {
    id: "Gate B",
    name: "East Gate (VIP & Hospitality)",
    capacity: 8000,
    currentCrowd: 2200,
    queueTimeMinutes: 8,
    status: GateStatus.OPEN,
    location: { x: 85, y: 50 }
  },
  {
    id: "Gate C",
    name: "Southeast Gate (General Admission)",
    capacity: 15000,
    currentCrowd: 7800,
    queueTimeMinutes: 15,
    status: GateStatus.OPEN,
    location: { x: 75, y: 80 }
  },
  {
    id: "Gate D",
    name: "South Gate (Bus & Rideshare Transit)",
    capacity: 18000,
    currentCrowd: 14900,
    queueTimeMinutes: 38,
    status: GateStatus.OPEN,
    location: { x: 50, y: 85 }
  },
  {
    id: "Gate E",
    name: "Southwest Gate (General Admission)",
    capacity: 12000,
    currentCrowd: 11500,
    queueTimeMinutes: 48,
    status: GateStatus.RESTRICTED,
    location: { x: 25, y: 80 }
  },
  {
    id: "Gate F",
    name: "West Gate (Supporter Groups Hub)",
    capacity: 16000,
    currentCrowd: 6100,
    queueTimeMinutes: 12,
    status: GateStatus.OPEN,
    location: { x: 15, y: 50 }
  }
];

const INITIAL_ROUTES: Route[] = [
  {
    id: "route-1",
    source: "North Metro Station",
    destination: "Main Concourse (North)",
    path: ["North Metro Station", "Gate A", "Main Concourse (North)"],
    blockedGates: ["Gate A"],
    baseDistanceMeters: 450
  },
  {
    id: "route-2",
    source: "North Metro Station (Alternative)",
    destination: "Main Concourse (North)",
    path: ["North Metro Station", "Gate B", "East Walkway", "Main Concourse (North)"],
    blockedGates: ["Gate B"],
    baseDistanceMeters: 850
  },
  {
    id: "route-3",
    source: "Rideshare Hub",
    destination: "Lower Bowl Seats (South)",
    path: ["Rideshare Hub", "Gate D", "Lower Bowl Seats (South)"],
    blockedGates: ["Gate D"],
    baseDistanceMeters: 300
  },
  {
    id: "route-4",
    source: "Rideshare Hub (Evasion Route)",
    destination: "Lower Bowl Seats (South)",
    path: ["Rideshare Hub", "Gate C", "East Concourse", "Lower Bowl Seats (South)"],
    blockedGates: ["Gate C"],
    baseDistanceMeters: 600
  },
  {
    id: "route-5",
    source: "West Parking Lot",
    destination: "West Supporter Section",
    path: ["West Parking Lot", "Gate F", "West Supporter Section"],
    blockedGates: ["Gate F"],
    baseDistanceMeters: 350
  },
  {
    id: "route-6",
    source: "West Parking Lot (Bypass Route)",
    destination: "West Supporter Section",
    path: ["West Parking Lot", "Gate E", "Southwest Ramp", "West Supporter Section"],
    blockedGates: ["Gate E"],
    baseDistanceMeters: 550
  }
];

const INITIAL_INCIDENTS: Incident[] = [
  {
    id: "inc-101",
    gateId: "Gate E",
    type: "Ticket Scanner Offline",
    severity: IncidentSeverity.HIGH,
    description: "4 out of 10 turnstile ticket scanners failed after a local power dip. Technical squad dispatched. Queue times spiking.",
    reportedAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(), // 25 min ago
    status: IncidentStatus.ACTIVE
  },
  {
    id: "inc-102",
    gateId: "Gate A",
    type: "Transit Bunching",
    severity: IncidentSeverity.MEDIUM,
    description: "Multiple metro trains arrived concurrently. Large crowd bottleneck forming at security lanes.",
    reportedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(), // 10 min ago
    status: IncidentStatus.ACTIVE
  }
];

const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: "ann-1",
    situation: "Gate E High Congestion Redirection",
    createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    english: "Attention fans at Southwest Gate E: Security lanes are experiencing long queues. Please proceed to West Gate F for faster entry. Staff are stationed to guide you.",
    spanish: "Atencion aficionados en la Puerta Sudoeste E: Las filas de seguridad presentan demoras. Por favor dirijanse a la Puerta Oeste F para un acceso mas rapido. El personal les guiara.",
    french: "Attention aux supporters a la Porte Sud-Ouest E : Les files d'attente de securite sont saturees. Veuillez vous diriger vers la Porte Ouest F pour une entree plus rapide.",
    portuguese: "Atencao torcedores no Portao Sudoeste E: As filas de seguranca estao com grande tempo de espera. Dirijam-se ao Portao Oeste F para entrada mais rapida."
  }
];

class LocalDatabase {
  private state: StadiumState;

  constructor() {
    this.state = {
      gates: JSON.parse(JSON.stringify(INITIAL_GATES)),
      incidents: JSON.parse(JSON.stringify(INITIAL_INCIDENTS)),
      routes: JSON.parse(JSON.stringify(INITIAL_ROUTES)),
      announcements: JSON.parse(JSON.stringify(INITIAL_ANNOUNCEMENTS))
    };
  }

  // Get current complete stadium state
  getState(): StadiumState {
    return this.state;
  }

  // Gates CRUD / Update
  getGates(): Gate[] {
    return this.state.gates;
  }

  getGate(id: string): Gate | undefined {
    return this.state.gates.find(g => g.id === id);
  }

  updateGate(id: string, updates: Partial<Omit<Gate, "id">>): Gate {
    const gate = this.getGate(id);
    if (!gate) {
      throw new Error(`Gate ${id} not found.`);
    }
    Object.assign(gate, updates);
    return gate;
  }

  // Incidents CRUD
  getIncidents(): Incident[] {
    return this.state.incidents;
  }

  reportIncident(gateId: string, type: string, severity: IncidentSeverity, description: string): Incident {
    const id = `inc-${Date.now()}`;
    const newIncident: Incident = {
      id,
      gateId,
      type,
      severity,
      description,
      reportedAt: new Date().toISOString(),
      status: IncidentStatus.ACTIVE
    };
    this.state.incidents.push(newIncident);

    // Auto-update gate status to RESTRICTED if incident is HIGH or CRITICAL
    if (severity === IncidentSeverity.HIGH || severity === IncidentSeverity.CRITICAL) {
      const gate = this.getGate(gateId);
      if (gate && gate.status === GateStatus.OPEN) {
        gate.status = GateStatus.RESTRICTED;
      }
    }

    return newIncident;
  }

  resolveIncident(id: string): Incident {
    const incident = this.state.incidents.find(inc => inc.id === id);
    if (!incident) {
      throw new Error(`Incident ${id} not found.`);
    }
    incident.status = IncidentStatus.RESOLVED;

    // Check if other active high/critical incidents remain on this gate. If not, restore gate to OPEN.
    const activeIncidentsOnGate = this.state.incidents.filter(
      inc => inc.gateId === incident.gateId &&
             inc.status === IncidentStatus.ACTIVE &&
             (inc.severity === IncidentSeverity.HIGH || inc.severity === IncidentSeverity.CRITICAL)
    );
    if (activeIncidentsOnGate.length === 0) {
      const gate = this.getGate(incident.gateId);
      if (gate) {
        gate.status = GateStatus.OPEN;
      }
    }

    return incident;
  }

  // Routes CRUD
  getRoutes(): Route[] {
    return this.state.routes;
  }

  // Announcements CRUD
  getAnnouncements(): Announcement[] {
    return this.state.announcements;
  }

  addAnnouncement(situation: string, en: string, es: string, fr: string, pt: string): Announcement {
    const id = `ann-${Date.now()}`;
    const newAnn: Announcement = {
      id,
      situation,
      createdAt: new Date().toISOString(),
      english: en,
      spanish: es,
      french: fr,
      portuguese: pt
    };
    this.state.announcements.unshift(newAnn); // Put newest announcements at the top
    return newAnn;
  }

  // Complete state reset
  reset() {
    this.state = {
      gates: JSON.parse(JSON.stringify(INITIAL_GATES)),
      incidents: JSON.parse(JSON.stringify(INITIAL_INCIDENTS)),
      routes: JSON.parse(JSON.stringify(INITIAL_ROUTES)),
      announcements: JSON.parse(JSON.stringify(INITIAL_ANNOUNCEMENTS))
    };
  }
}

export const db = new LocalDatabase();

