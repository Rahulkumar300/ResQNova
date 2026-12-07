import bcrypt from "bcryptjs";
import { db, setSetting } from "./db.ts";
import { evaluateGroundReality } from "./services/verificationEngine.ts";

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3600000).toISOString();
}

export function seedDatabaseIfEmpty() {
  const userCount = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
  if (userCount > 0) {
    return;
  }

  const now = new Date().toISOString();
  setSetting("freshness_threshold_hours", process.env.FRESHNESS_THRESHOLD_HOURS || "6");
  setSetting("conflict_radius_km", "3");

  // 1. Seed user_roles (all 6 roles)
  const roles = [
    {
      role_key: "citizen",
      display_name: "Citizen",
      description: "Report incidents, trigger SOS, view verified shelters & hospitals.",
      permissions: JSON.stringify(["read_public", "create_sos", "create_incident"]),
    },
    {
      role_key: "rescue_team",
      display_name: "Rescue Team",
      description: "Respond to SOS, update rescue missions, submit field telemetry.",
      permissions: JSON.stringify([
        "read_public",
        "update_missions",
        "update_sos",
        "field_verification",
      ]),
    },
    {
      role_key: "hospital_admin",
      display_name: "Hospital Administrator",
      description: "Manage hospital bed counts, ER status, ambulances, and medical updates.",
      permissions: JSON.stringify(["read_public", "manage_hospitals", "request_resources"]),
    },
    {
      role_key: "shelter_manager",
      display_name: "Shelter Manager",
      description: "Manage shelter occupancy, amenities, and verification timestamps.",
      permissions: JSON.stringify(["read_public", "manage_shelters", "request_resources"]),
    },
    {
      role_key: "government_authority",
      display_name: "Government Authority",
      description: "Verify ground reality reports, assign rescue missions, manage allocations.",
      permissions: JSON.stringify([
        "read_public",
        "verify_incidents",
        "assign_missions",
        "manage_resources",
        "view_analytics",
      ]),
    },
    {
      role_key: "super_admin",
      display_name: "Super Admin",
      description: "Full platform control including user roles, settings, and audit logs.",
      permissions: JSON.stringify(["*"]),
    },
  ];

  const insertRole = db.prepare(
    `INSERT INTO user_roles (role_key, display_name, description, permissions, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const r of roles) {
    insertRole.run(r.role_key, r.display_name, r.description, r.permissions, now, now);
  }

  // 2. Seed Demo Users (password: ResQNova@2026)
  const passwordHash = bcrypt.hashSync("ResQNova@2026", 10);
  const users = [
    {
      id: "usr-citizen-01",
      full_name: "Aarav Sharma (Demo Citizen)",
      email: "citizen@resqnova.demo",
      phone: "+91-98000-11001",
      role: "citizen",
      location: "Kurla West, Mumbai Sector 4",
      organization: "Community Volunteer",
    },
    {
      id: "usr-rescue-01",
      full_name: "Capt. Vikram Nair (Demo Rescue Lead)",
      email: "rescue@resqnova.demo",
      phone: "+91-98000-22002",
      role: "rescue_team",
      location: "Dadar NDRF Staging Base",
      organization: "NDRF Rapid Water Unit Alpha",
    },
    {
      id: "usr-hospital-01",
      full_name: "Dr. Meera Kulkarni (Demo Hospital Admin)",
      email: "hospital@resqnova.demo",
      phone: "+91-98000-33003",
      role: "hospital_admin",
      location: "Parel Medical Corridor",
      organization: "Metro Trauma & Emergency Center",
    },
    {
      id: "usr-shelter-01",
      full_name: "Rohan Deshmukh (Demo Shelter Manager)",
      email: "shelter@resqnova.demo",
      phone: "+91-98000-44004",
      role: "shelter_manager",
      location: "Bandra-Kurla Civic Complex",
      organization: "Civic Relief Camp #1",
    },
    {
      id: "usr-gov-01",
      full_name: "IAS Kavita Rao (Demo Authority Officer)",
      email: "authority@resqnova.demo",
      phone: "+91-98000-55005",
      role: "government_authority",
      location: "State Emergency Operations Center",
      organization: "State Disaster Management Authority",
    },
    {
      id: "usr-admin-01",
      full_name: "Siddharth Verma (Demo Super Admin)",
      email: "admin@resqnova.demo",
      phone: "+91-98000-66006",
      role: "super_admin",
      location: "ResQNova Command HQ",
      organization: "ResQNova Operations",
    },
  ];

  const insertUser = db.prepare(
    `INSERT INTO users (id, full_name, email, phone, password_hash, role, location, organization, is_active, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`
  );
  for (const u of users) {
    insertUser.run(
      u.id,
      u.full_name,
      u.email,
      u.phone,
      passwordHash,
      u.role,
      u.location,
      u.organization,
      now,
      now
    );
  }

  // 3. Seed 10 Sample Shelters
  const shelters = [
    {
      id: "shl-01",
      name: "[DEMO] BKC Civic Relief Dome",
      address: "Plot G-4, Bandra-Kurla Complex, Mumbai",
      lat: 19.0652,
      lng: 72.8673,
      total: 500,
      occ: 420,
      status: "Limited Capacity",
      food: 1,
      water: 1,
      elec: 1,
      med: 1,
      wash: 1,
      acc: 1,
      verifiedAgoH: 0.8,
    },
    {
      id: "shl-02",
      name: "[DEMO] Dadar Municipal School Shelter",
      address: "Bhavani Shankar Rd, Dadar West",
      lat: 19.0196,
      lng: 72.8424,
      total: 350,
      occ: 195,
      status: "Available",
      food: 1,
      water: 1,
      elec: 1,
      med: 1,
      wash: 1,
      acc: 1,
      verifiedAgoH: 1.2,
    },
    {
      id: "shl-03",
      name: "[DEMO] Kurla Railway Transit Camp",
      address: "Station Road East, Kurla",
      lat: 19.0657,
      lng: 72.8794,
      total: 280,
      occ: 280,
      status: "Full",
      food: 1,
      water: 1,
      elec: 0,
      med: 0,
      wash: 1,
      acc: 0,
      verifiedAgoH: 2.0,
    },
    {
      id: "shl-04",
      name: "[DEMO] Andheri Sports Complex Hall",
      address: "Veera Desai Rd, Andheri West",
      lat: 19.1267,
      lng: 72.8316,
      total: 650,
      occ: 310,
      status: "Available",
      food: 1,
      water: 1,
      elec: 1,
      med: 1,
      wash: 1,
      acc: 1,
      verifiedAgoH: 0.5,
    },
    {
      id: "shl-05",
      name: "[DEMO] Sion Community Auditorium",
      address: "Sion Circle Sector 2",
      lat: 19.0434,
      lng: 72.8617,
      total: 220,
      occ: 185,
      status: "Limited Capacity",
      food: 1,
      water: 0,
      elec: 1,
      med: 0,
      wash: 1,
      acc: 1,
      verifiedAgoH: 3.1,
    },
    {
      id: "shl-06",
      name: "[DEMO] Chembur Polytechnic Safe House",
      address: "VN Purav Marg, Chembur",
      lat: 19.0522,
      lng: 72.9005,
      total: 400,
      occ: 120,
      status: "Available",
      food: 1,
      water: 1,
      elec: 1,
      med: 1,
      wash: 1,
      acc: 0,
      verifiedAgoH: 1.7,
    },
    {
      id: "shl-07",
      name: "[DEMO] Mahim Coastal Community Center",
      address: "Cadell Road, Mahim",
      lat: 19.0358,
      lng: 72.8396,
      total: 180,
      occ: 0,
      status: "Temporarily Closed",
      food: 0,
      water: 0,
      elec: 0,
      med: 0,
      wash: 0,
      acc: 0,
      verifiedAgoH: 5.5,
    },
    {
      id: "shl-08",
      name: "[DEMO] Powai Lakeview Convention Shelter",
      address: "Adi Shankaracharya Marg, Powai",
      lat: 19.1197,
      lng: 72.9051,
      total: 450,
      occ: 175,
      status: "Available",
      food: 1,
      water: 1,
      elec: 1,
      med: 1,
      wash: 1,
      acc: 1,
      verifiedAgoH: 1.1,
    },
    {
      id: "shl-09",
      name: "[DEMO] Ghatkopar West Relief Depot",
      address: "LBS Marg, Ghatkopar West",
      lat: 19.086,
      lng: 72.9081,
      total: 300,
      occ: 250,
      status: "Limited Capacity",
      food: 1,
      water: 1,
      elec: 1,
      med: 0,
      wash: 1,
      acc: 0,
      verifiedAgoH: 9.2,
    },
    {
      id: "shl-10",
      name: "[DEMO] Wadala Port Warehouse Annex",
      address: "Anik Depot Road, Wadala",
      lat: 19.0169,
      lng: 72.8742,
      total: 240,
      occ: 90,
      status: "Unverified",
      food: 1,
      water: 1,
      elec: 0,
      med: 0,
      wash: 1,
      acc: 0,
      verifiedAgoH: 11.4,
    },
  ];

  const insertShelter = db.prepare(
    `INSERT INTO shelters (id, name, address, latitude, longitude, total_capacity, current_occupancy, status, food_available, water_available, electricity_available, medical_facilities, washroom_facilities, accessibility_support, manager_id, last_verified_at, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'usr-shelter-01', ?, 1, ?, ?)`
  );
  for (const s of shelters) {
    const ts = hoursAgo(s.verifiedAgoH);
    insertShelter.run(
      s.id,
      s.name,
      s.address,
      s.lat,
      s.lng,
      s.total,
      s.occ,
      s.status,
      s.food,
      s.water,
      s.elec,
      s.med,
      s.wash,
      s.acc,
      ts,
      ts,
      ts
    );
  }

  // 4. Seed 8 Sample Hospitals
  const hospitals = [
    {
      id: "hosp-01",
      name: "[DEMO] Metro Trauma & Emergency Center",
      loc: "Parel",
      addr: "Dr. E Borges Rd, Parel, Mumbai",
      lat: 19.0022,
      lng: 72.8415,
      contact: "+91-22-2410-7000",
      status: "High Load",
      totalBeds: 320,
      availBeds: 42,
      icu: 6,
      staff: 84,
      amb: 7,
      fac: ["Trauma ICU", "Burn Unit", "Dialysis", "Blood Bank", "CT Scan"],
      agoH: 0.4,
    },
    {
      id: "hosp-02",
      name: "[DEMO] Sion Public General Hospital",
      loc: "Sion",
      addr: "Sion East Medical Campus",
      lat: 19.0403,
      lng: 72.8602,
      contact: "+91-22-2407-6381",
      status: "Critical Capacity",
      totalBeds: 450,
      availBeds: 11,
      icu: 2,
      staff: 92,
      amb: 4,
      fac: ["Emergency OT", "Ventilators", "Blood Bank", "Pediatric ER"],
      agoH: 1.5,
    },
    {
      id: "hosp-03",
      name: "[DEMO] Bandra Lilavati Civic Wing",
      loc: "Bandra West",
      addr: "A-791 Bandra Reclamation",
      lat: 19.051,
      lng: 72.8286,
      contact: "+91-22-2656-8000",
      status: "Operational",
      totalBeds: 260,
      availBeds: 78,
      icu: 14,
      staff: 68,
      amb: 9,
      fac: ["Cardiac ICU", "Trauma Bay", "Oxygen Plant", "Helipad"],
      agoH: 0.9,
    },
    {
      id: "hosp-04",
      name: "[DEMO] Cooper Emergency Hospital",
      loc: "Vile Parle West",
      addr: "Bhaktivedanta Swami Marg, Juhu",
      lat: 19.1079,
      lng: 72.8364,
      contact: "+91-22-2620-7254",
      status: "Operational",
      totalBeds: 300,
      availBeds: 64,
      icu: 10,
      staff: 75,
      amb: 6,
      fac: ["Orthopedic Trauma", "X-Ray", "Flood-Disease Isolation"],
      agoH: 2.2,
    },
    {
      id: "hosp-05",
      name: "[DEMO] Kurla Bhabha Medical Unit",
      loc: "Kurla West",
      addr: "Belgrami Rd, Kurla West",
      lat: 19.0704,
      lng: 72.8739,
      contact: "+91-22-2650-0241",
      status: "Diverting",
      totalBeds: 180,
      availBeds: 0,
      icu: 0,
      staff: 31,
      amb: 2,
      fac: ["First Aid Stabilization", "Triage Tent"],
      agoH: 8.7,
    },
    {
      id: "hosp-06",
      name: "[DEMO] Powai Hiranandani Relief Hospital",
      loc: "Powai",
      addr: "Hillside Ave, Powai",
      lat: 19.1204,
      lng: 72.9126,
      contact: "+91-22-2576-3300",
      status: "Operational",
      totalBeds: 220,
      availBeds: 53,
      icu: 11,
      staff: 60,
      amb: 8,
      fac: ["ICU", "Surgical Suite", "Dialysis", "Burn Care"],
      agoH: 1.1,
    },
    {
      id: "hosp-07",
      name: "[DEMO] Rajawadi Municipal Medical Center",
      loc: "Ghatkopar East",
      addr: "MG Road, Ghatkopar East",
      lat: 19.0791,
      lng: 72.9044,
      contact: "+91-22-2102-4150",
      status: "High Load",
      totalBeds: 290,
      availBeds: 29,
      icu: 4,
      staff: 54,
      amb: 5,
      fac: ["Emergency Trauma", "Waterborne Infection Ward", "Blood Bank"],
      agoH: 7.4,
    },
    {
      id: "hosp-08",
      name: "[DEMO] Chembur Apollo Care Annex",
      loc: "Chembur",
      addr: "Sion-Trombay Rd, Chembur",
      lat: 19.0548,
      lng: 72.8981,
      contact: "+91-22-2528-9900",
      status: "Operational",
      totalBeds: 190,
      availBeds: 47,
      icu: 8,
      staff: 49,
      amb: 6,
      fac: ["ICU", "Ambulance Dispatch", "Pediatrics", "Pharmacy"],
      agoH: 1.8,
    },
  ];

  const insertHosp = db.prepare(
    `INSERT INTO hospitals (id, name, location_name, address, latitude, longitude, contact_info, emergency_dept_status, total_beds, available_beds, icu_beds_available, medical_staff_available, ambulances_available, medical_facilities, admin_id, last_updated, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'usr-hospital-01', ?, 1, ?, ?)`
  );
  for (const h of hospitals) {
    const ts = hoursAgo(h.agoH);
    insertHosp.run(
      h.id,
      h.name,
      h.loc,
      h.addr,
      h.lat,
      h.lng,
      h.contact,
      h.status,
      h.totalBeds,
      h.availBeds,
      h.icu,
      h.staff,
      h.amb,
      JSON.stringify(h.fac),
      ts,
      ts,
      ts
    );
  }

  // 5. Seed 5 Sample Rescue Teams
  const teams = [
    {
      id: "team-01",
      name: "[DEMO] NDRF Water Rescue Unit Alpha",
      spec: "Swiftwater & Flood Evacuation",
      avail: "Deployed",
      totalP: 24,
      availP: 6,
      lat: 19.064,
      lng: 72.875,
      base: "Kurla Flood Sector",
      contact: "+91-98000-71001",
    },
    {
      id: "team-02",
      name: "[DEMO] Urban Search & Collapse Bravo",
      spec: "Structural Collapse & Heavy Extraction",
      avail: "Deployed",
      totalP: 20,
      availP: 8,
      lat: 19.028,
      lng: 72.848,
      base: "Dadar Staging Ground",
      contact: "+91-98000-71002",
    },
    {
      id: "team-03",
      name: "[DEMO] HazMat & Fire Containment Charlie",
      spec: "Industrial Fire & Chemical Containment",
      avail: "Available",
      totalP: 18,
      availP: 18,
      lat: 19.051,
      lng: 72.905,
      base: "Chembur Fire Station",
      contact: "+91-98000-71003",
    },
    {
      id: "team-04",
      name: "[DEMO] Rapid Medical Triage Delta",
      spec: "Mobile EMT & Trauma Evacuation",
      avail: "Available",
      totalP: 16,
      availP: 14,
      lat: 19.095,
      lng: 72.845,
      base: "Andheri Airbase Helipad",
      contact: "+91-98000-71004",
    },
    {
      id: "team-05",
      name: "[DEMO] Road Clearance & Engineering Echo",
      spec: "Debris Removal & Landslide Clearance",
      avail: "Standby",
      totalP: 15,
      availP: 12,
      lat: 19.115,
      lng: 72.898,
      base: "Powai Highway Depot",
      contact: "+91-98000-71005",
    },
  ];

  const insertTeam = db.prepare(
    `INSERT INTO rescue_teams (id, team_name, specialization, availability, personnel_count, available_personnel, latitude, longitude, base_location, contact_info, lead_user_id, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'usr-rescue-01', 1, ?, ?)`
  );
  for (const t of teams) {
    insertTeam.run(
      t.id,
      t.name,
      t.spec,
      t.avail,
      t.totalP,
      t.availP,
      t.lat,
      t.lng,
      t.base,
      t.contact,
      now,
      now
    );
  }

  // 6. Seed 15 Sample Incidents (including duplicates, conflicts, stale updates, verified, unverified)
  const incidents = [
    {
      id: "inc-01",
      code: "INC-2026-001",
      title: "[DEMO] Severe Waterlogging at Kurla LBS Underpass",
      category: "Flood",
      severity: "Critical",
      desc: "Water level reached 1.4 meters under Kurla LBS flyover; 14 vehicles submerged and commuters stranded on elevated median.",
      lat: 19.0672,
      lng: 72.8781,
      loc: "Kurla West LBS Underpass",
      repId: "usr-rescue-01",
      repName: "Capt. Vikram Nair",
      repRole: "rescue_team",
      source: "rescue_team",
      agoH: 0.7,
      blocked: 1,
      status: "Verified",
      officerRemarks: "Confirmed by NDRF Boat Unit Alpha on site; traffic diverted.",
    },
    {
      id: "inc-02",
      code: "INC-2026-002",
      title: "[DEMO] Flooded Arterial Road Near Kurla Station",
      category: "Flood",
      severity: "High",
      desc: "Citizen report of knee-to-waist high flood water along Kurla East approach road blocking buses.",
      lat: 19.0661,
      lng: 72.8805,
      loc: "Kurla East Station Rd",
      repId: "usr-citizen-01",
      repName: "Aarav Sharma",
      repRole: "citizen",
      source: "citizen",
      agoH: 1.1,
      blocked: 1,
      status: "Evidence Available",
      officerRemarks: null,
    },
    {
      id: "inc-03",
      code: "INC-2026-003",
      title: "[DEMO] Eastern Express Highway Kurla Exit Passable?",
      category: "Road Blockage",
      severity: "Moderate",
      desc: "Reported that Kurla northbound slip road has cleared and is passable for ambulances.",
      lat: 19.0689,
      lng: 72.8835,
      loc: "EEH Kurla Northbound Exit",
      repId: "usr-citizen-01",
      repName: "Local Commuter Feed",
      repRole: "citizen",
      source: "citizen",
      agoH: 0.9,
      blocked: 0,
      status: "Conflicting Reports",
      officerRemarks: "Contradicts active Road Blockage report INC-2026-004 0.4 km away. Scout dispatched.",
    },
    {
      id: "inc-04",
      code: "INC-2026-004",
      title: "[DEMO] Fallen Banyan Tree Blocking EEH Kurla Slip Road",
      category: "Road Blockage",
      severity: "High",
      desc: "Large uprooted tree and snapped power lines completely blocking both lanes of EEH Kurla slip road.",
      lat: 19.0695,
      lng: 72.8852,
      loc: "EEH Kurla Slip Road",
      repId: "usr-gov-01",
      repName: "Traffic Control Room",
      repRole: "government_authority",
      source: "authorized_officer",
      agoH: 1.4,
      blocked: 1,
      status: "Conflicting Reports",
      officerRemarks: "Conflicting with citizen report claiming route is cleared; awaiting Engineering Echo confirmation.",
    },
    {
      id: "inc-05",
      code: "INC-2026-005",
      title: "[DEMO] Transformer Fire at Chembur Industrial Lane",
      category: "Fire",
      severity: "Critical",
      desc: "Substation transformer exploded during storm surge; dense smoke affecting nearby residential block.",
      lat: 19.0518,
      lng: 72.9041,
      loc: "Chembur Industrial Estate",
      repId: "usr-gov-01",
      repName: "IAS Kavita Rao",
      repRole: "government_authority",
      source: "authorized_officer",
      agoH: 0.5,
      blocked: 0,
      status: "Verified",
      officerRemarks: "Fire Brigade & HazMat Charlie mobilized; power isolated.",
    },
    {
      id: "inc-06",
      code: "INC-2026-006",
      title: "[DEMO] Partial Wall Collapse in Old Dadar Chawl",
      category: "Building Damage",
      severity: "Critical",
      desc: "Ground-plus-two masonry wall partially collapsed due to foundation saturation; 6 residents evacuated, 2 possibly trapped.",
      lat: 19.0211,
      lng: 72.8452,
      loc: "Dadar East Naigaon",
      repId: "usr-rescue-01",
      repName: "Capt. Vikram Nair",
      repRole: "rescue_team",
      source: "rescue_team",
      agoH: 1.6,
      blocked: 1,
      status: "Verified",
      officerRemarks: "Search & Collapse Bravo on site with acoustic sensors.",
    },
    {
      id: "inc-07",
      code: "INC-2026-007",
      title: "[DEMO] Drinking Water Contamination Alert in Sion",
      category: "Water Shortage",
      severity: "High",
      desc: "Sewage backflow suspected near municipal water main in Sion Sector 2; residents need bottled water tankers.",
      lat: 19.0445,
      lng: 72.8632,
      loc: "Sion Sector 2",
      repId: "usr-shelter-01",
      repName: "Rohan Deshmukh",
      repRole: "shelter_manager",
      source: "verified_organization",
      agoH: 2.3,
      blocked: 0,
      status: "Under Review",
      officerRemarks: "Municipal water quality lab sample requested.",
    },
    {
      id: "inc-08",
      code: "INC-2026-008",
      title: "[DEMO] Dialysis Patients Requiring Urgent Evacuation",
      category: "Medical Emergency",
      severity: "Critical",
      desc: "Four chronic dialysis patients stranded at ground-floor clinic surrounded by floodwater in Dharavi border.",
      lat: 19.0418,
      lng: 72.8529,
      loc: "Dharavi 90ft Road",
      repId: "usr-hospital-01",
      repName: "Dr. Meera Kulkarni",
      repRole: "hospital_admin",
      source: "verified_organization",
      agoH: 0.4,
      blocked: 0,
      status: "Verified",
      officerRemarks: "Ambulance & high-clearance rescue vehicle assigned.",
    },
    {
      id: "inc-09",
      code: "INC-2026-009",
      title: "[DEMO] Missing Elderly Resident Near Mahim Causeway",
      category: "Missing Persons",
      severity: "High",
      desc: "72-year-old resident last seen near Mahim Bus Depot during heavy squall; family submitted photo & clothing details.",
      lat: 19.0398,
      lng: 72.8404,
      loc: "Mahim Causeway South",
      repId: "usr-citizen-01",
      repName: "Aarav Sharma",
      repRole: "citizen",
      source: "citizen",
      agoH: 3.4,
      blocked: 0,
      status: "Under Review",
      officerRemarks: "Circulated to shelter intake desks and coastal patrol.",
    },
    {
      id: "inc-10",
      code: "INC-2026-010",
      title: "[DEMO] Food Ration Delay at Ghatkopar Shelter",
      category: "Food Shortage",
      severity: "Moderate",
      desc: "Evening meal convoy delayed due to flooded approach road; 250 evacuees require ready-to-eat packets.",
      lat: 19.0856,
      lng: 72.9078,
      loc: "Ghatkopar West Depot",
      repId: "usr-shelter-01",
      repName: "Rohan Deshmukh",
      repRole: "shelter_manager",
      source: "verified_organization",
      agoH: 2.8,
      blocked: 0,
      status: "Verified",
      officerRemarks: "Alternate route via LBS North approved for supply truck.",
    },
    {
      id: "inc-11",
      code: "INC-2026-011",
      title: "[DEMO] Generator Failure at Wadala Warehouse Shelter",
      category: "Shelter Problem",
      severity: "High",
      desc: "Backup diesel generator failed at Wadala shelter; lighting and charging stations offline.",
      lat: 19.0172,
      lng: 72.8748,
      loc: "Wadala Anik Depot",
      repId: "usr-citizen-01",
      repName: "Citizen Volunteer",
      repRole: "citizen",
      source: "citizen",
      agoH: 9.5,
      blocked: 0,
      status: "Outdated",
      officerRemarks: "Report older than 6h freshness threshold without follow-up confirmation.",
    },
    {
      id: "inc-12",
      code: "INC-2026-012",
      title: "[DEMO] Landslide Mudflow Warning Along Powai Hill Slope",
      category: "Other",
      severity: "High",
      desc: "Loose soil and boulders sliding onto service lane near IIT Powai back gate after continuous rainfall.",
      lat: 19.1312,
      lng: 72.9145,
      loc: "Powai Hill Slope",
      repId: "usr-citizen-01",
      repName: "Campus Watch",
      repRole: "citizen",
      source: "citizen",
      agoH: 1.9,
      blocked: 1,
      status: "Evidence Available",
      officerRemarks: null,
    },
    {
      id: "inc-13",
      code: "INC-2026-013",
      title: "[DEMO] Unverified Social Rumor: Bandra Sea Link Closed",
      category: "Road Blockage",
      severity: "Low",
      desc: "Unverified forwarded report claiming Bandra-Worli Sea Link pillars damaged. No official confirmation.",
      lat: 19.0301,
      lng: 72.8154,
      loc: "Bandra-Worli Sea Link",
      repId: "usr-citizen-01",
      repName: "Anonymous Forward",
      repRole: "citizen",
      source: "citizen",
      agoH: 4.5,
      blocked: 0,
      status: "Rejected",
      officerRemarks: "Debunked by Coastal Police & Bridge Structural Inspection Unit.",
    },
    {
      id: "inc-14",
      code: "INC-2026-014",
      title: "[DEMO] Coastal Storm Surge Flooding Versova Jetty",
      category: "Flood",
      severity: "High",
      desc: "High tide combined with cyclone gust pushing seawater 120m inland at Versova fishing settlement.",
      lat: 19.1351,
      lng: 72.8146,
      loc: "Versova Jetty Road",
      repId: "usr-citizen-01",
      repName: "Fisheries Coop",
      repRole: "citizen",
      source: "verified_organization",
      agoH: 8.2,
      blocked: 0,
      status: "Outdated",
      officerRemarks: "High tide cycle ended; awaiting fresh low-tide assessment.",
    },
    {
      id: "inc-15",
      code: "INC-2026-015",
      title: "[DEMO] Mithi River Bank Overflow Sensor Trigger",
      category: "Flood",
      severity: "Critical",
      desc: "River gauge near Vakola-BKC crossing exceeded danger mark by 0.6m; low-lying huts advised to evacuate.",
      lat: 19.0725,
      lng: 72.8624,
      loc: "Mithi River BKC Bridge",
      repId: "usr-gov-01",
      repName: "Hydrology Telemetry Officer",
      repRole: "government_authority",
      source: "authorized_officer",
      agoH: 0.3,
      blocked: 0,
      status: "Unverified",
      officerRemarks: null,
    },
  ];

  const insertIncident = db.prepare(
    `INSERT INTO incidents (id, incident_code, title, category, severity, description, latitude, longitude, location_name, reporter_id, reporter_name, reporter_role, source_type, reported_at, is_road_blocked, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );

  for (const inc of incidents) {
    const ts = hoursAgo(inc.agoH);
    insertIncident.run(
      inc.id,
      inc.code,
      inc.title,
      inc.category,
      inc.severity,
      inc.desc,
      inc.lat,
      inc.lng,
      inc.loc,
      inc.repId,
      inc.repName,
      inc.repRole,
      inc.source,
      ts,
      inc.blocked,
      ts,
      ts
    );
  }

  // 7. Seed Evidence for several incidents
  const evidenceItems = [
    {
      id: "ev-01",
      incId: "inc-01",
      url: "https://images.unsplash.com/photo-1547683905-f686c993aae5?w=800&auto=format&fit=crop",
      type: "image",
      name: "kurla_underpass_waterlevel.jpg",
      meta: { camera: "Field Tablet", exifTimestamp: hoursAgo(0.6), note: "DEMO placeholder photo" },
    },
    {
      id: "ev-02",
      incId: "inc-02",
      url: "https://images.unsplash.com/photo-1583245177184-4ab51c5f0871?w=800&auto=format&fit=crop",
      type: "image",
      name: "kurla_station_flood.jpg",
      meta: { device: "Mobile Upload", capturedAt: hoursAgo(1.0), note: "DEMO placeholder photo" },
    },
    {
      id: "ev-03",
      incId: "inc-05",
      url: "https://images.unsplash.com/photo-1519817650390-64a93db51149?w=800&auto=format&fit=crop",
      type: "image",
      name: "chembur_substation_smoke.jpg",
      meta: { source: "Drone Recon", capturedAt: hoursAgo(0.45), note: "DEMO placeholder photo" },
    },
    {
      id: "ev-04",
      incId: "inc-06",
      url: "https://images.unsplash.com/photo-1590496793929-36417d3117de?w=800&auto=format&fit=crop",
      type: "image",
      name: "dadar_wall_collapse.jpg",
      meta: { source: "NDRF Unit Bravo", capturedAt: hoursAgo(1.5), note: "DEMO placeholder photo" },
    },
    {
      id: "ev-05",
      incId: "inc-12",
      url: "https://images.unsplash.com/photo-1605727216801-e27ce1d0cc28?w=800&auto=format&fit=crop",
      type: "image",
      name: "powai_mudflow_slope.jpg",
      meta: { source: "Campus Security", capturedAt: hoursAgo(1.8), note: "DEMO placeholder photo" },
    },
  ];

  const insertEvidence = db.prepare(
    `INSERT INTO incident_evidence (id, incident_id, file_url, file_type, file_name, metadata_json, uploaded_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'usr-rescue-01', ?, ?)`
  );
  for (const ev of evidenceItems) {
    insertEvidence.run(ev.id, ev.incId, ev.url, ev.type, ev.name, JSON.stringify(ev.meta), now, now);
  }

  // 8. Seed 20 Sample Verification Records (15 primary latest + 5 historical/re-verification passes = 20 rows)
  const insertVR = db.prepare(
    `INSERT INTO verification_records (id, incident_id, is_latest, status, confidence_score, freshness_score, evidence_score, source_type, factors_json, ai_assessment, ai_risk_level, ai_model_used, officer_id, officer_name, officer_remarks, verified_at, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Local Heuristic AI Engine (Demo Seed)', ?, ?, ?, ?, 1, ?, ?)`
  );
  const insertVH = db.prepare(
    `INSERT INTO verification_history (id, verification_id, incident_id, previous_status, new_status, action_by, action_by_name, action_by_role, remarks, is_ai_action, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  // First insert 5 earlier verification pass records (is_latest = 0) to represent multi-pass verification records
  for (let idx = 0; idx < 5; idx++) {
    const inc = incidents[idx];
    const evalRes = evaluateGroundReality(inc.id);
    const vrId = `vr-hist-${idx + 1}`;
    const ts = hoursAgo(inc.agoH + 0.3);
    insertVR.run(
      vrId,
      inc.id,
      0,
      "Unverified",
      Math.max(15, evalRes.confidenceScore - 18),
      evalRes.freshnessScore,
      0,
      inc.source,
      JSON.stringify(evalRes.factors),
      `Initial automated intake screening for ${inc.code}. Awaiting corroboration and evidence review.`,
      inc.severity,
      null,
      null,
      "Initial triage pass before field update.",
      null,
      ts,
      ts
    );
  }

  // Now insert 15 latest verification records (one per incident -> total 20 verification_records!)
  for (let i = 0; i < incidents.length; i++) {
    const inc = incidents[i];
    const evalRes = evaluateGroundReality(inc.id);
    const vrId = `vr-${String(i + 1).padStart(2, "0")}`;
    const ts = hoursAgo(inc.agoH);
    const isHumanDone = ["Verified", "Rejected", "Conflicting Reports"].includes(inc.status);
    const aiText = `AI Ground Assessment (${inc.code}): Source reliability ${evalRes.factors.source_reliability.score}/100, freshness ${evalRes.freshnessScore}/100 (${evalRes.factors.timestamp_freshness.age_hours}h old). ${
      evalRes.conflictDetected
        ? "Cross-report conflict detected nearby — flagged for human review."
        : evalRes.factors.cross_report_comparison.nearby_report_count > 0
        ? `${evalRes.factors.cross_report_comparison.nearby_report_count} nearby report(s) cross-referenced.`
        : "No nearby corroborating reports yet."
    } GPS location is not treated as proof of event.`;

    insertVR.run(
      vrId,
      inc.id,
      1,
      inc.status,
      evalRes.confidenceScore,
      evalRes.freshnessScore,
      evalRes.evidenceScore,
      inc.source,
      JSON.stringify(evalRes.factors),
      aiText,
      inc.severity,
      isHumanDone ? "usr-gov-01" : null,
      isHumanDone ? "IAS Kavita Rao" : null,
      inc.officerRemarks,
      inc.status === "Verified" ? ts : null,
      ts,
      ts
    );

    insertVH.run(
      `vh-init-${i + 1}`,
      vrId,
      inc.id,
      "Unverified",
      inc.status,
      isHumanDone ? "usr-gov-01" : null,
      isHumanDone ? "IAS Kavita Rao" : "Ground Reality Verification Engine",
      isHumanDone ? "government_authority" : "system",
      inc.officerRemarks || "Automated intake evaluation completed.",
      isHumanDone ? 0 : 1,
      ts
    );
  }

  // 9. Seed 15 Sample Resource Records across all 7 categories
  const resources = [
    { id: "res-01", name: "[DEMO] Ready-to-Eat Meal Packs", cat: "Food", unit: "packs", avail: 1450, req: 2000, thresh: 500, loc: "Central Relief Hub BKC", status: "Low Stock" },
    { id: "res-02", name: "[DEMO] High-Energy Biscuit Cartons", cat: "Food", unit: "cartons", avail: 420, req: 400, thresh: 100, loc: "Andheri Logistics Depot", status: "Adequate" },
    { id: "res-03", name: "[DEMO] 20L Potable Water Jerrycans", cat: "Drinking Water", unit: "cans", avail: 310, req: 900, thresh: 350, loc: "Sion Municipal Store", status: "Critical Shortage" },
    { id: "res-04", name: "[DEMO] Water Purification Chlorine Tablets", cat: "Drinking Water", unit: "boxes", avail: 600, req: 500, thresh: 150, loc: "Central Relief Hub BKC", status: "Adequate" },
    { id: "res-05", name: "[DEMO] Trauma & Antibiotic Emergency Kits", cat: "Medicines", unit: "kits", avail: 95, req: 250, thresh: 100, loc: "Parel Medical Store", status: "Critical Shortage" },
    { id: "res-06", name: "[DEMO] ORS & Rehydration Sachets", cat: "Medicines", unit: "boxes", avail: 540, req: 500, thresh: 120, loc: "Dadar Civic Dispensary", status: "Adequate" },
    { id: "res-07", name: "[DEMO] Thermal Woollen Blankets", cat: "Blankets", unit: "units", avail: 880, req: 1200, thresh: 300, loc: "Andheri Sports Warehouse", status: "Low Stock" },
    { id: "res-08", name: "[DEMO] Waterproof Emergency Tarpaulins", cat: "Blankets", unit: "sheets", avail: 340, req: 300, thresh: 80, loc: "Chembur Relief Depot", status: "Adequate" },
    { id: "res-09", name: "[DEMO] Inflatable Rescue Boats (IRB)", cat: "Rescue Equipment", unit: "boats", avail: 6, req: 14, thresh: 4, loc: "NDRF Dadar Base", status: "Critical Shortage" },
    { id: "res-10", name: "[DEMO] Hydraulic Concrete Cutters", cat: "Rescue Equipment", unit: "sets", avail: 12, req: 12, thresh: 4, loc: "Dadar Staging Ground", status: "Adequate" },
    { id: "res-11", name: "[DEMO] Life Jackets & Throw Rings", cat: "Rescue Equipment", unit: "vests", avail: 210, req: 250, thresh: 60, loc: "Mahim Coastal Depot", status: "Low Stock" },
    { id: "res-12", name: "[DEMO] 4x4 High-Clearance Rescue Trucks", cat: "Emergency Vehicles", unit: "vehicles", avail: 9, req: 12, thresh: 4, loc: "Central Motor Pool", status: "Dispatched" },
    { id: "res-13", name: "[DEMO] ALS Mobile Ambulances", cat: "Emergency Vehicles", unit: "vehicles", avail: 14, req: 18, thresh: 5, loc: "Parel Medical Corridor", status: "Low Stock" },
    { id: "res-14", name: "[DEMO] Sterile Burn Dressings & Splints", cat: "Medical Supplies", unit: "packs", avail: 390, req: 400, thresh: 100, loc: "Sion Hospital Store", status: "Adequate" },
    { id: "res-15", name: "[DEMO] Portable Oxygen Concentrators", cat: "Medical Supplies", unit: "units", avail: 18, req: 40, thresh: 20, loc: "Powai Medical Hub", status: "Critical Shortage" },
  ];

  const insertResource = db.prepare(
    `INSERT INTO resources (id, name, category, unit, available_quantity, required_quantity, low_stock_threshold, location_name, allocation_status, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  for (const r of resources) {
    insertResource.run(
      r.id,
      r.name,
      r.cat,
      r.unit,
      r.avail,
      r.req,
      r.thresh,
      r.loc,
      r.status,
      now,
      now
    );
  }

  // 10. Seed Emergency SOS Requests
  const sosItems = [
    {
      id: "sos-01",
      code: "SOS-2026-101",
      type: "Flood Trapped Family",
      lat: 19.0675,
      lng: 72.8772,
      loc: "Kurla West Pipe Road, Bldg 12",
      people: 5,
      desc: "Ground floor flooded up to chest level; 2 seniors and 1 infant waiting on mezzanine.",
      contact: "+91-98000-11001",
      status: "In Progress",
      teamId: "team-01",
      teamName: "[DEMO] NDRF Water Rescue Unit Alpha",
      notes: "Boat unit dispatched, ETA 8 mins.",
      agoH: 0.4,
    },
    {
      id: "sos-02",
      code: "SOS-2026-102",
      type: "Medical Evacuation",
      lat: 19.0415,
      lng: 72.8531,
      loc: "Dharavi Cross Lane 4",
      people: 4,
      desc: "4 dialysis patients require urgent transfer to Metro Trauma Center.",
      contact: "+91-98000-33003",
      status: "Assigned",
      teamId: "team-04",
      teamName: "[DEMO] Rapid Medical Triage Delta",
      notes: "High-clearance ambulance assigned.",
      agoH: 0.5,
    },
    {
      id: "sos-03",
      code: "SOS-2026-103",
      type: "Structural Collapse",
      lat: 19.0213,
      lng: 72.8455,
      loc: "Dadar East Chawl #7",
      people: 2,
      desc: "Two residents unaccounted for after rear staircase collapse.",
      contact: "+91-98000-99103",
      status: "Under Review",
      teamId: null,
      teamName: null,
      notes: "Cross-checking with INC-2026-006.",
      agoH: 1.1,
    },
  ];

  const insertSos = db.prepare(
    `INSERT INTO emergency_requests (id, sos_code, user_id, user_name, emergency_type, latitude, longitude, location_name, people_count, description, contact_number, status, assigned_team_id, assigned_team_name, responder_notes, is_demo, created_at, updated_at)
     VALUES (?, ?, 'usr-citizen-01', 'Aarav Sharma (Demo Citizen)', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  for (const s of sosItems) {
    const ts = hoursAgo(s.agoH);
    insertSos.run(
      s.id,
      s.code,
      s.type,
      s.lat,
      s.lng,
      s.loc,
      s.people,
      s.desc,
      s.contact,
      s.status,
      s.teamId,
      s.teamName,
      s.notes,
      ts,
      ts
    );
  }

  // 11. Seed Rescue Missions
  const missions = [
    {
      id: "msn-01",
      code: "MSN-2026-01",
      title: "[DEMO] Evacuate Kurla Underpass & Pipe Road",
      teamId: "team-01",
      incId: "inc-01",
      sosId: "sos-01",
      loc: "Kurla West LBS Sector",
      lat: 19.0672,
      lng: 72.8781,
      prio: "Critical",
      status: "In Progress",
      notes: "2 inflatable boats deployed.",
    },
    {
      id: "msn-02",
      code: "MSN-2026-02",
      title: "[DEMO] Dadar Structural Extraction Operation",
      teamId: "team-02",
      incId: "inc-06",
      sosId: "sos-03",
      loc: "Dadar East Naigaon",
      lat: 19.0211,
      lng: 72.8452,
      prio: "Critical",
      status: "Accepted",
      notes: "Acoustic search underway.",
    },
    {
      id: "msn-03",
      code: "MSN-2026-03",
      title: "[DEMO] Verify & Clear EEH Kurla Slip Road Conflict",
      teamId: "team-05",
      incId: "inc-04",
      sosId: null,
      loc: "EEH Kurla Slip Road",
      lat: 19.0695,
      lng: 72.8852,
      prio: "High",
      status: "Assigned",
      notes: "Confirm whether road is blocked or cleared and remove fallen tree.",
    },
  ];

  const insertMission = db.prepare(
    `INSERT INTO rescue_missions (id, mission_code, title, team_id, incident_id, sos_id, location_name, latitude, longitude, priority, status, assigned_by, notes, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'usr-gov-01', ?, 1, ?, ?)`
  );
  for (const m of missions) {
    insertMission.run(
      m.id,
      m.code,
      m.title,
      m.teamId,
      m.incId,
      m.sosId,
      m.loc,
      m.lat,
      m.lng,
      m.prio,
      m.status,
      m.notes,
      now,
      now
    );
  }

  // 12. Seed Resource Requests
  db.prepare(
    `INSERT INTO resource_requests (id, resource_id, requested_quantity, destination, requested_by, requested_by_name, priority, status, notes, is_demo, created_at, updated_at)
     VALUES ('req-01', 'res-03', 200, 'Sion Community Auditorium Shelter', 'usr-shelter-01', 'Rohan Deshmukh (Demo Shelter Manager)', 'Critical', 'Approved', 'Immediate water tanker dispatch needed.', 1, ?, ?)`
  ).run(now, now);

  // 13. Seed Notifications
  const notifications = [
    {
      id: "ntf-01",
      role: "all",
      type: "emergency_sos",
      title: "[DEMO] Active SOS SOS-2026-101 in Kurla West",
      message: "5 residents trapped by rising floodwaters; NDRF Water Rescue Unit Alpha en route.",
      link: "/sos",
    },
    {
      id: "ntf-02",
      role: "government_authority",
      type: "verification_update",
      title: "[DEMO] Conflicting Ground Reports Detected (Kurla EEH)",
      message: "INC-2026-003 (Passable) conflicts with INC-2026-004 (Blocked). Officer verification needed.",
      link: "/verification/inc-04",
    },
    {
      id: "ntf-03",
      role: "all",
      type: "shelter_capacity",
      title: "[DEMO] Kurla Railway Transit Camp Reached Full Capacity",
      message: "280/280 beds occupied. Redirect citizens to Andheri Sports Complex or Chembur Safe House.",
      link: "/shelters",
    },
    {
      id: "ntf-04",
      role: "hospital_admin",
      type: "hospital_availability",
      title: "[DEMO] Outdated Hospital Update Warning: Kurla Bhabha Unit",
      message: "Hospital record has not been updated in over 8 hours. Please verify bed and ER status.",
      link: "/hospitals",
    },
    {
      id: "ntf-05",
      role: "government_authority",
      type: "resource_shortage",
      title: "[DEMO] Critical Shortage: Potable Water & Trauma Kits",
      message: "4 essential resource lines are currently flagged as Critical Shortage.",
      link: "/resources",
    },
  ];
  const insertNotif = db.prepare(
    `INSERT INTO notifications (id, user_id, target_role, type, title, message, link, is_read, is_demo, created_at)
     VALUES (?, NULL, ?, ?, ?, ?, ?, 0, 1, ?)`
  );
  for (const n of notifications) {
    insertNotif.run(n.id, n.role, n.type, n.title, n.message, n.link, now);
  }

  // 14. Seed Activity Logs
  db.prepare(
    `INSERT INTO activity_logs (id, actor_id, actor_name, actor_role, action, entity_type, entity_id, details, created_at)
     VALUES ('log-01', 'usr-gov-01', 'IAS Kavita Rao (Demo Authority Officer)', 'government_authority', 'VERIFICATION_VERIFIED', 'incident', 'inc-01', 'Verified INC-2026-001 after NDRF field telemetry confirmation.', ?)`
  ).run(now);
}
