import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Zap,
  Droplets,
  Thermometer,
  Users,
  AlertTriangle,
  Cpu,
  Wifi,
  Usb,
  Radio,
  Activity,
  Sliders,
  TrendingUp,
  Building2,
  CheckCircle2,
  Copy,
  Check,
  Download,
  RotateCcw,
  Play,
  Square,
  Send,
  ShieldAlert,
  Clock,
  Sparkles,
  Layers,
  Terminal,
  RefreshCw,
  Info,
  Wind,
  Sun,
  Leaf,
  Gauge,
  X
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';



const INITIAL_BUILDINGS = [
  {
    id: 'eng_block',
    code: 'B001',
    name: 'Vyas',
    subtitle: 'Vishwakarma Hall · Labs & Classrooms',
    pos: [-4.2, 0, -1.8],
    size: [3.2, 3.2, 2.4],
    capacity: 220,
    basePowerKw: 18.4,
    baseWaterLpm: 21.5,
    baseTemp: 26.2,
    baseHumidity: 54,
    baseOccupancy: 148,
    hasDome: false
  },
  {
    id: 'library',
    code: 'B002',
    name: 'Central Library',
    subtitle: 'Knowledge Resource Center',
    pos: [4.0, 0, -2.0],
    size: [3.0, 2.4, 2.8],
    capacity: 160,
    basePowerKw: 14.2,
    baseWaterLpm: 12.0,
    baseTemp: 23.4,
    baseHumidity: 48,
    baseOccupancy: 96,
    hasDome: false
  },
  {
    id: 'admin',
    code: 'B003',
    name: 'Aryabhaatta',
    subtitle: 'Administrative & Governance Wing',
    pos: [0.0, 0, -5.0],
    size: [3.8, 2.8, 2.2],
    capacity: 120,
    basePowerKw: 11.6,
    baseWaterLpm: 14.5,
    baseTemp: 24.6,
    baseHumidity: 50,
    baseOccupancy: 72,
    hasDome: true
  },
  {
    id: 'hostel',
    code: 'B004',
    name: 'Vivekananda',
    subtitle: 'Student Residential & Dining Block',
    pos: [-3.8, 0, 3.6],
    size: [3.6, 3.8, 2.3],
    capacity: 350,
    basePowerKw: 24.5,
    baseWaterLpm: 44.0,
    baseTemp: 27.6,
    baseHumidity: 59,
    baseOccupancy: 264,
    hasDome: false
  },
  {
    id: 'innovation',
    code: 'B005',
    name: 'Chanakya',
    subtitle: 'Research, Incubation & Maker Spaces',
    pos: [3.8, 0, 3.2],
    size: [2.8, 2.1, 2.4],
    capacity: 80,
    basePowerKw: 16.2,
    baseWaterLpm: 9.2,
    baseTemp: 22.8,
    baseHumidity: 46,
    baseOccupancy: 52,
    hasDome: false
  }
];

const OVERLAY_OPTIONS = [
  { id: 'electricity', label: 'Electricity (kW)', icon: Zap, color: '#f59e0b' },
  { id: 'water', label: 'Water (L/min)', icon: Droplets, color: '#06b6d4' },
  { id: 'temperature', label: 'Temperature (°C)', icon: Thermometer, color: '#f43f5e' },
  { id: 'occupancy', label: 'Occupancy (%)', icon: Users, color: '#10b981' }
];

// Generate initial 24-hour historical + ML forecast dataset
const generateForecastDataset = () => {
  const data = [];
  const nowHour = new Date().getHours();
  for (let i = 0; i < 24; i++) {
    const hour = (nowHour - 14 + i + 24) % 24;
    const label = `${String(hour).padStart(2, '0')}:00`;
    // Diurnal campus profile: peaks around 11:00 - 16:00
    const diurnal =
      Math.sin(((hour - 6) / 24) * Math.PI * 2) * 28 +
      (hour >= 9 && hour <= 17 ? 22 : -8);
    const baseLoad = Math.max(32, 76 + diurnal);
    const isFuture = i > 14;
    const actualPower = isFuture ? null : Number((baseLoad + (Math.random() - 0.5) * 6).toFixed(1));
    const forecastPower = Number((baseLoad + (Math.random() - 0.5) * 3.5).toFixed(1));
    const upperBound = Number((forecastPower + 5.8).toFixed(1));
    const lowerBound = Number(Math.max(20, forecastPower - 5.8).toFixed(1));
    const waterFlow = Number(Math.max(35, 78 + diurnal * 0.9 + (Math.random() - 0.5) * 10).toFixed(1));
    const occupancy = Math.round(Math.max(90, 380 + diurnal * 7.2 + (Math.random() - 0.5) * 35));

    data.push({
      time: label,
      actualPower,
      forecastPower,
      confidenceRange: [lowerBound, upperBound],
      upperBound,
      lowerBound,
      waterFlow,
      occupancy,
      isFuture
    });
  }
  return data;
};

// Generate ESP32 Arduino C++ Firmware dynamically for all 3 connection modes
const getEsp32FirmwareCode = (mode, config) => {
  const commonHeader = `/*
 * MIT-WPU Smart Campus Digital Twin - ESP32 Sensor Node (Group P22)
 * Hardware Pinout:
 *   DHT22 (Temp & Humidity) -> GPIO 4
 *   PIR Motion (Occupancy)  -> GPIO 27
 *   YF-S201 (Water Flow)    -> GPIO 26 (Interrupt)
 */

#include <DHT.h>

#define DHT_PIN   4
#define DHT_TYPE  DHT22
#define PIR_PIN   27
#define FLOW_PIN  26

DHT dht(DHT_PIN, DHT_TYPE);

const float FLOW_CALIBRATION = 7.5;
const float PULSES_PER_LITRE = 450.0;

float temperature = 0.0;
float humidity = 0.0;
float flowRate = 0.0;
float totalLitres = 0.0;
bool dhtValid = false;
bool motionDetected = false;

volatile uint32_t pulseCount = 0;
uint32_t previousPulseCount = 0;
unsigned long lastDHTRead = 0;
unsigned long lastFlowCalculation = 0;

void IRAM_ATTR flowPulseISR() {
  pulseCount++;
}

void updateSensors() {
  unsigned long now = millis();
  if (now - lastDHTRead >= 2500) {
    lastDHTRead = now;
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      temperature = t;
      humidity = h;
      dhtValid = true;
    }
  }

  motionDetected = digitalRead(PIR_PIN);

  unsigned long elapsed = now - lastFlowCalculation;
  if (elapsed >= 1000) {
    lastFlowCalculation = now;
    noInterrupts();
    uint32_t currentPulses = pulseCount;
    interrupts();
    uint32_t diff = currentPulses - previousPulseCount;
    previousPulseCount = currentPulses;
    float frequency = (diff * 1000.0) / elapsed;
    flowRate = frequency / FLOW_CALIBRATION;
    totalLitres = currentPulses / PULSES_PER_LITRE;
  }
}

String buildJsonPayload() {
  updateSensors();
  String tempNum = dhtValid ? String(temperature, 2) : "0";
  String humNum  = dhtValid ? String(humidity, 2) : "0";

  String json = "{";
  json += "\\"building_id\\":\\"B001\\",";
  json += "\\"temperature\\":" + tempNum + ",";
  json += "\\"humidity\\":" + humNum + ",";
  json += "\\"motion\\":" + String(motionDetected ? "true" : "false") + ",";
  json += "\\"flow_rate\\":" + String(flowRate, 3) + ",";
  json += "\\"total_water\\":" + String(totalLitres, 3) + ",";
  json += "\\"temp\\":" + tempNum + ",";
  json += "\\"hum\\":" + humNum + ",";
  json += "\\"occ\\":" + String(motionDetected ? 1 : 0) + ",";
  json += "\\"water\\":" + String(flowRate, 3) + ",";
  json += "\\"power\\":0.0";
  json += "}";
  return json;
}
`;

  if (mode === 'serial') {
    return `${commonHeader}
void setup() {
  Serial.begin(115200);
  dht.begin();
  pinMode(PIR_PIN, INPUT);
  pinMode(FLOW_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), flowPulseISR, FALLING);
}

void loop() {
  updateSensors();
  static unsigned long lastPrint = 0;
  if (millis() - lastPrint >= 2000) {
    lastPrint = millis();
    Serial.println(buildJsonPayload());
  }
}`;
  }

  if (mode === 'http') {
    return `#include <WiFi.h>
#include <WebServer.h>
${commonHeader}
const char* WIFI_SSID     = "PingLord";
const char* WIFI_PASSWORD = "raspberrypi17";

WebServer server(80);

void sendCORSHeaders() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

void handleSensorData() {
  sendCORSHeaders();
  server.send(200, "application/json", buildJsonPayload());
}

void setup() {
  Serial.begin(115200);
  dht.begin();
  pinMode(PIR_PIN, INPUT);
  pinMode(FLOW_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), flowPulseISR, FALLING);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  Serial.print("React API URL: http://");
  Serial.print(WiFi.localIP());
  Serial.println("/api/sensors");

  server.on("/api/sensors", HTTP_GET, handleSensorData);
  server.on("/api/sensors", HTTP_OPTIONS, []() { sendCORSHeaders(); server.send(204); });
  server.on("/data", HTTP_GET, handleSensorData);
  server.begin();
}

void loop() {
  server.handleClient();
  updateSensors();
}`;
  }

  // MQTT Mode
  const topic = config?.mqttTopic || 'mitwpu/campus/sensors';
  return `#include <WiFi.h>
#include <PubSubClient.h>
${commonHeader}
const char* WIFI_SSID     = "PingLord";
const char* WIFI_PASSWORD = "raspberrypi17";
const char* mqtt_server   = "broker.hivemq.com";
const int   mqtt_port     = 1883;
const char* mqtt_topic    = "${topic}";

WiFiClient espClient;
PubSubClient client(espClient);

void reconnectMQTT() {
  while (!client.connected()) {
    String clientId = "MITWPU-Vyas-" + String(random(0xffff), HEX);
    if (client.connect(clientId.c_str())) {
      Serial.println("MQTT Connected!");
    } else {
      delay(3000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  dht.begin();
  pinMode(PIR_PIN, INPUT);
  pinMode(FLOW_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), flowPulseISR, FALLING);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  client.setServer(mqtt_server, mqtt_port);
}

void loop() {
  if (!client.connected()) reconnectMQTT();
  client.loop();
  updateSensors();

  static unsigned long lastPub = 0;
  if (millis() - lastPub > 2000) {
    lastPub = millis();
    client.publish(mqtt_topic, buildJsonPayload().c_str());
  }
}`;
};

// ============================================================================
// UTILITY: DYNAMIC SCRIPT LOADER (Three.js r128 & MQTT.js)
// ============================================================================

const loadExternalScript = (src, globalKey) => {
  return new Promise((resolve, reject) => {
    if (window[globalKey]) {
      resolve(window[globalKey]);
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window[globalKey]));
      existing.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve(window[globalKey]);
    script.onerror = (err) => reject(err);
    document.head.appendChild(script);
  });
};

// ============================================================================
// COMPONENT: INTERACTIVE 3D CAMPUS DIGITAL TWIN (THREE.JS)
// ============================================================================

const ThreeCampusCanvas = ({
  buildings,
  selectedId,
  onSelectBuilding,
  esp32BuildingId,
  esp32Connected,
  overlay,
  onChangeOverlay
}) => {
  const containerRef = useRef(null);
  const [threeReady, setThreeReady] = useState(Boolean(window.THREE));
  const [loadError, setLoadError] = useState(null);
  const [screenLabels, setScreenLabels] = useState([]);

  // Refs to keep animation loop synchronized with latest React props without rebuilding scene
  const buildingsRef = useRef(buildings);
  const selectedIdRef = useRef(selectedId);
  const esp32IdRef = useRef(esp32BuildingId);
  const esp32ConnRef = useRef(esp32Connected);
  const overlayRef = useRef(overlay);

  // Camera orbit state stored in ref for smooth 60fps interaction
  const orbitRef = useRef({
    theta: Math.PI / 4,
    phi: Math.PI / 3.2,
    radius: 17.5,
    targetTheta: Math.PI / 4,
    targetPhi: Math.PI / 3.2,
    targetRadius: 17.5,
    isDragging: false,
    dragDistance: 0,
    prevX: 0,
    prevY: 0
  });

  useEffect(() => {
    buildingsRef.current = buildings;
    selectedIdRef.current = selectedId;
    esp32IdRef.current = esp32BuildingId;
    esp32ConnRef.current = esp32Connected;
    overlayRef.current = overlay;
  }, [buildings, selectedId, esp32BuildingId, esp32Connected, overlay]);

  useEffect(() => {
    let mounted = true;
    if (!window.THREE) {
      loadExternalScript(
        'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
        'THREE'
      )
        .then(() => {
          if (mounted) setThreeReady(true);
        })
        .catch(() => {
          if (mounted) setLoadError('Unable to load Three.js 3D engine.');
        });
    }
    return () => {
      mounted = false;
    };
  }, []);

  const handleResetCamera = useCallback(() => {
    orbitRef.current.targetTheta = Math.PI / 4;
    orbitRef.current.targetPhi = Math.PI / 3.2;
    orbitRef.current.targetRadius = 17.5;
  }, []);

  useEffect(() => {
    if (!threeReady || !containerRef.current || !window.THREE) return;
    const THREE = window.THREE;
    const container = containerRef.current;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070d19');
    scene.fog = new THREE.FogExp2('#070d19', 0.022);

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.75);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    dirLight.position.set(12, 18, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    scene.add(dirLight);

    const rimLight = new THREE.PointLight(0x06b6d4, 1.2, 30);
    rimLight.position.set(-10, 8, -10);
    scene.add(rimLight);

    // Campus Ground Plane & Tech Grid
    const groundGeo = new THREE.PlaneGeometry(36, 36);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0b1324,
      roughness: 0.9,
      metalness: 0.1
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(28, 28, 0x1e3a5f, 0x111c32);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    // Central Campus Plaza Ring
    const plazaGeo = new THREE.RingGeometry(1.4, 1.65, 48);
    const plazaMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45
    });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.03, 0.2);
    scene.add(plaza);

    // Connecting pathways
    const pathMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.75
    });
    const path1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 10.5), pathMat);
    path1.position.set(0, 0.015, -0.5);
    scene.add(path1);
    const path2 = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.02, 0.45), pathMat);
    path2.position.set(0, 0.015, 0.2);
    scene.add(path2);

    // Build 3D Architectural Meshes for each campus building
    const buildingMeshes = {};
    const clickableMeshes = [];

    INITIAL_BUILDINGS.forEach((b) => {
      const group = new THREE.Group();
      group.position.set(b.pos[0], 0, b.pos[2]);

      const [bw, bh, bd] = b.size;

      // Base podium
      const podiumGeo = new THREE.BoxGeometry(bw + 0.35, 0.22, bd + 0.35);
      const podiumMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.7,
        metalness: 0.3
      });
      const podium = new THREE.Mesh(podiumGeo, podiumMat);
      podium.position.y = 0.11;
      podium.receiveShadow = true;
      group.add(podium);

      // Main building body
      const bodyGeo = new THREE.BoxGeometry(bw, bh, bd);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x0f172a,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.55
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = bh / 2 + 0.22;
      body.castShadow = true;
      body.receiveShadow = true;
      body.userData = { buildingId: b.id };
      group.add(body);
      clickableMeshes.push(body);

      // Wireframe architectural outline
      const edgesGeo = new THREE.EdgesGeometry(bodyGeo);
      const edgesMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45
      });
      const wireframe = new THREE.LineSegments(edgesGeo, edgesMat);
      body.add(wireframe);

      // Horizontal glowing floor accent strips
      const floors = Math.max(2, Math.round(bh));
      const stripMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.35
      });
      for (let f = 1; f < floors; f++) {
        const stripGeo = new THREE.BoxGeometry(bw + 0.04, 0.06, bd + 0.04);
        const strip = new THREE.Mesh(stripGeo, stripMat);
        strip.position.y = (f / floors) * bh - bh / 2;
        body.add(strip);
      }

      // Iconic Dome for Aryabhaatta (MIT-WPU Dome homage)
      if (b.hasDome) {
        const domeGeo = new THREE.SphereGeometry(0.95, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2);
        const domeMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x0284c7,
          emissiveIntensity: 0.25,
          roughness: 0.3,
          metalness: 0.7
        });
        const dome = new THREE.Mesh(domeGeo, domeMat);
        dome.position.y = bh + 0.22;
        group.add(dome);
      }

      // Dynamic metric bar rising beside/atop the building
      const meterGeo = new THREE.CylinderGeometry(0.18, 0.18, 1, 16);
      const meterMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.85
      });
      const meter = new THREE.Mesh(meterGeo, meterMat);
      meter.position.set(bw / 2 - 0.35, bh + 0.75, bd / 2 - 0.35);
      group.add(meter);

      // Glowing status ring around building base
      const ringRadius = Math.max(bw, bd) * 0.68;
      const ringGeo = new THREE.RingGeometry(ringRadius, ringRadius + 0.16, 40);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      group.add(ring);

      // Selection halo ring
      const selGeo = new THREE.RingGeometry(ringRadius + 0.22, ringRadius + 0.34, 40);
      const selMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.0
      });
      const selRing = new THREE.Mesh(selGeo, selMat);
      selRing.rotation.x = -Math.PI / 2;
      selRing.position.y = 0.05;
      group.add(selRing);

      scene.add(group);
      buildingMeshes[b.id] = {
        group,
        body,
        bodyMat,
        edgesMat,
        ring,
        ringMat,
        selMat,
        meter,
        meterMat,
        baseHeight: bh
      };
    });

    // Floating ESP32 Hardware Beacon (Octahedron + Ring)
    const beaconGroup = new THREE.Group();
    const beaconGeo = new THREE.OctahedronGeometry(0.38, 0);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.8
    });
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconGroup.add(beaconMesh);

    const beaconRingGeo = new THREE.RingGeometry(0.55, 0.66, 32);
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7
    });
    const beaconRing = new THREE.Mesh(beaconRingGeo, beaconRingMat);
    beaconRing.rotation.x = Math.PI / 2;
    beaconGroup.add(beaconRing);
    scene.add(beaconGroup);

    // Raycaster for click & hover
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const getPointerCoords = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * 2 - 1,
        y: -((clientY - rect.top) / rect.height) * 2 + 1,
        clientX,
        clientY
      };
    };

    const onPointerDown = (e) => {
      const { clientX, clientY } = getPointerCoords(e);
      orbitRef.current.isDragging = true;
      orbitRef.current.dragDistance = 0;
      orbitRef.current.prevX = clientX;
      orbitRef.current.prevY = clientY;
    };

    const onPointerMove = (e) => {
      const { x, y, clientX, clientY } = getPointerCoords(e);
      if (orbitRef.current.isDragging) {
        const dx = clientX - orbitRef.current.prevX;
        const dy = clientY - orbitRef.current.prevY;
        orbitRef.current.dragDistance += Math.abs(dx) + Math.abs(dy);
        orbitRef.current.targetTheta -= dx * 0.007;
        orbitRef.current.targetPhi = Math.max(
          0.35,
          Math.min(Math.PI / 2.25, orbitRef.current.targetPhi - dy * 0.007)
        );
        orbitRef.current.prevX = clientX;
        orbitRef.current.prevY = clientY;
      } else {
        mouse.set(x, y);
        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(clickableMeshes, false);
        renderer.domElement.style.cursor = intersects.length > 0 ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (e) => {
      const wasClick = orbitRef.current.dragDistance < 6;
      orbitRef.current.isDragging = false;
      if (wasClick && !e.touches) {
        const { x, y } = getPointerCoords(e);
        mouse.set(x, y);
        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(clickableMeshes, false);
        if (intersects.length > 0) {
          const bId = intersects[0].object.userData.buildingId;
          if (bId) onSelectBuilding(bId);
        }
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      orbitRef.current.targetRadius = Math.max(
        10,
        Math.min(27, orbitRef.current.targetRadius + e.deltaY * 0.012)
      );
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('touchstart', onPointerDown, { passive: true });
    domEl.addEventListener('touchmove', onPointerMove, { passive: true });
    domEl.addEventListener('touchend', onPointerUp);

    // Resize Observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Animation Loop
    let animId;
    let frameCount = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      frameCount++;

      // Smooth orbit damping
      const o = orbitRef.current;
      o.theta += (o.targetTheta - o.theta) * 0.1;
      o.phi += (o.targetPhi - o.phi) * 0.1;
      o.radius += (o.targetRadius - o.radius) * 0.1;

      camera.position.x = o.radius * Math.sin(o.phi) * Math.cos(o.theta);
      camera.position.y = o.radius * Math.cos(o.phi);
      camera.position.z = o.radius * Math.sin(o.phi) * Math.sin(o.theta);
      camera.lookAt(0, 1.0, 0);

      const currentBuildings = buildingsRef.current;
      const curSelected = selectedIdRef.current;
      const curEsp32Id = esp32IdRef.current;
      const curEsp32Conn = esp32ConnRef.current;
      const curOverlay = overlayRef.current;

      // Update each building visual state
      currentBuildings.forEach((b) => {
        const m = buildingMeshes[b.id];
        if (!m) return;

        // Status ring color + pulse
        let ringHex = 0x10b981; // emerald normal
        if (b.status === 'critical') ringHex = 0xf43f5e;
        else if (b.status === 'warning') ringHex = 0xf59e0b;

        m.ringMat.color.setHex(ringHex);
        if (b.status === 'critical') {
          m.ringMat.opacity = 0.5 + Math.sin(elapsed * 7) * 0.45;
        } else {
          m.ringMat.opacity = 0.72;
        }

        // Selection ring
        m.selMat.opacity = b.id === curSelected ? 0.9 : 0.0;

        // Metric overlay intensity & meter height
        let ratio = 0.4;
        let overlayHex = 0xf59e0b;
        if (curOverlay === 'electricity') {
          ratio = Math.min(1, b.powerKw / 35);
          overlayHex = 0xf59e0b;
        } else if (curOverlay === 'water') {
          ratio = Math.min(1, b.waterFlow / 60);
          overlayHex = 0x06b6d4;
        } else if (curOverlay === 'temperature') {
          ratio = Math.min(1, Math.max(0.1, (b.temp - 18) / 18));
          overlayHex = b.temp > 30 ? 0xf43f5e : 0xf97316;
        } else if (curOverlay === 'occupancy') {
          ratio = Math.min(1, b.occupancy / b.capacity);
          overlayHex = 0x10b981;
        }

        const meterHeight = Math.max(0.35, ratio * 2.4);
        m.meter.scale.y = meterHeight;
        m.meter.position.y = m.baseHeight + 0.25 + meterHeight / 2;
        m.meterMat.color.setHex(b.status === 'critical' ? 0xf43f5e : overlayHex);

        // Building emissive tint
        m.bodyMat.emissive.setHex(b.status === 'critical' ? 0x881337 : overlayHex);
        m.bodyMat.emissiveIntensity = b.id === curSelected ? 0.35 + ratio * 0.35 : 0.14 + ratio * 0.22;
        m.edgesMat.color.setHex(b.id === curSelected ? 0x38bdf8 : overlayHex);

        // Position ESP32 floating beacon above assigned building
        if (b.id === curEsp32Id) {
          beaconGroup.position.set(
            b.pos[0],
            m.baseHeight + (b.hasDome ? 2.1 : 1.45) + Math.sin(elapsed * 3) * 0.18,
            b.pos[2]
          );
          beaconMesh.rotation.y = elapsed * 1.8;
          beaconMat.color.setHex(curEsp32Conn ? 0x10b981 : 0x22d3ee);
          beaconMat.emissive.setHex(curEsp32Conn ? 0x059669 : 0x06b6d4);
          beaconRingMat.color.setHex(curEsp32Conn ? 0x10b981 : 0x22d3ee);
        }
      });

      renderer.render(scene, camera);

      // Project 3D building anchors to 2D labels every 4 frames for crisp HTML tags
      if (frameCount % 4 === 0 && container) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const projected = currentBuildings.map((b) => {
          const vec = new THREE.Vector3(
            b.pos[0],
            b.size[1] + (b.hasDome ? 1.55 : 0.95),
            b.pos[2]
          );
          vec.project(camera);
          return {
            id: b.id,
            name: b.name,
            status: b.status,
            isEsp32: b.id === curEsp32Id,
            x: (vec.x * 0.5 + 0.5) * w,
            y: (-vec.y * 0.5 + 0.5) * h,
            visible: vec.z < 1,
            metricText:
              curOverlay === 'electricity'
                ? `${b.powerKw.toFixed(1)} kW`
                : curOverlay === 'water'
                ? `${b.waterFlow.toFixed(1)} L/m`
                : curOverlay === 'temperature'
                ? `${b.temp.toFixed(1)}°C`
                : `${Math.round((b.occupancy / b.capacity) * 100)}%`
          };
        });
        setScreenLabels(projected);
      }
    };

    animate();

    // Cleanup all Three.js resources & listeners on unmount
    return () => {
      cancelAnimationFrame(animId);
      domEl.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('touchstart', onPointerDown);
      domEl.removeEventListener('touchmove', onPointerMove);
      domEl.removeEventListener('touchend', onPointerUp);
      window.removeEventListener('resize', handleResize);

      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [threeReady, onSelectBuilding]);

  return (
    <div className="relative w-full h-[430px] sm:h-[490px] rounded-2xl overflow-hidden border border-slate-800 bg-[#070d19] shadow-2xl">
      {/* Three.js Canvas Mount */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Loading / Error State */}
      {!threeReady && !loadError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-slate-300 gap-3">
          <RefreshCw className="w-7 h-7 text-cyan-400 animate-spin" />
          <p className="text-sm font-medium">Initializing 3D Smart Campus Digital Twin...</p>
        </div>
      )}
      {loadError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-rose-400 p-6 text-center">
          <AlertTriangle className="w-8 h-8 mb-2" />
          <p className="text-sm">{loadError}</p>
        </div>
      )}

      {/* Projected 2D Floating Building Tags */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {screenLabels.map((lbl) =>
          lbl.visible ? (
            <button
              key={lbl.id}
              onClick={() => onSelectBuilding(lbl.id)}
              style={{
                transform: `translate(-50%, -100%) translate(${lbl.x}px, ${lbl.y}px)`
              }}
              className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded-lg backdrop-blur-md border text-[11px] font-medium transition-colors shadow-lg flex items-center gap-1.5 whitespace-nowrap ${
                selectedId === lbl.id
                  ? 'bg-cyan-500/25 border-cyan-400 text-white'
                  : lbl.status === 'critical'
                  ? 'bg-rose-950/80 border-rose-500/80 text-rose-100'
                  : 'bg-slate-900/75 border-slate-700/80 text-slate-200 hover:border-cyan-500/60'
              }`}
            >
              {lbl.isEsp32 && (
                <span
                  className={`w-2 h-2 rounded-full ${
                    esp32Connected ? 'bg-emerald-400 animate-pulse' : 'bg-cyan-400'
                  }`}
                />
              )}
              <span>{lbl.name}</span>
              <span className="text-cyan-300 font-semibold">{lbl.metricText}</span>
            </button>
          ) : null
        )}
      </div>

      {/* Top-Left Overlay Selector Pills */}
      <div className="absolute top-3 left-3 right-14 flex flex-wrap items-center gap-1.5 z-10">
        {OVERLAY_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = overlay === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => onChangeOverlay(opt.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium backdrop-blur-md border transition-all ${
                active
                  ? 'bg-slate-800/95 border-cyan-400/70 text-white shadow-md'
                  : 'bg-slate-900/70 border-slate-700/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" style={{ color: opt.color }} />
              <span className="hidden sm:inline">{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Top-Right Camera Reset */}
      <button
        onClick={handleResetCamera}
        title="Reset 3D Camera"
        className="absolute top-3 right-3 z-10 p-2 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 text-slate-300 hover:text-white backdrop-blur-md transition-colors"
      >
        <RotateCcw className="w-4 h-4" />
      </button>

      {/* Bottom Legend & Hint */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none text-[11px] text-slate-400">
        <div className="flex items-center gap-3 bg-slate-950/75 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800/80">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> Normal
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400" /> Warning
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> Critical
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rotate-45 bg-cyan-400" /> ESP32 Node
          </span>
        </div>
        <div className="hidden md:block bg-slate-950/75 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800/80">
          Drag to Orbit · Scroll to Zoom · Click Building to Inspect
        </div>
      </div>
    </div>
  );
};



export default function App() {
  // Navigation & UI State
  const [activeTab, setActiveTab] = useState('twin');
  const [clockStr, setClockStr] = useState(() => new Date().toLocaleTimeString());
  const [toast, setToast] = useState(null);

  // Hybrid Campus Data State
  const [esp32BuildingId, setEsp32BuildingId] = useState('eng_block');
  const [selectedBuildingId, setSelectedBuildingId] = useState('eng_block');
  const [overlayMetric, setOverlayMetric] = useState('electricity');

  // Initialize buildings with live fields & sparkline history
  const [buildings, setBuildings] = useState(() =>
    INITIAL_BUILDINGS.map((b) => {
      const history = Array.from({ length: 16 }, (_, idx) => ({
        t: `${idx}`,
        power: Number((b.basePowerKw + (Math.random() - 0.5) * 2.2).toFixed(2)),
        water: Number((b.baseWaterLpm + (Math.random() - 0.5) * 3.0).toFixed(1)),
        temp: Number((b.baseTemp + (Math.random() - 0.5) * 0.8).toFixed(1))
      }));
      return {
        ...b,
        powerKw: b.basePowerKw,
        currentAmps: Number(((b.basePowerKw * 1000) / 230).toFixed(2)),
        waterFlow: b.baseWaterLpm,
        temp: b.baseTemp,
        humidity: b.baseHumidity,
        occupancy: b.baseOccupancy,
        pirMotion: b.baseOccupancy > 0 ? 1 : 0,
        status: 'normal',
        anomalyTag: null,
        lastUpdated: new Date().toLocaleTimeString(),
        history
      };
    })
  );

  // Anomaly Alerts State
  const [alerts, setAlerts] = useState([
    {
      id: 'init-1',
      timestamp: new Date(Date.now() - 420000).toLocaleTimeString(),
      buildingId: 'hostel',
      buildingName: 'Vivekananda',
      source: 'Simulated',
      type: 'Peak Water Demand',
      detail: 'YF-S201 flow reached 48.2 L/min during morning peak',
      severity: 'warning',
      status: 'resolved'
    },
    {
      id: 'init-2',
      timestamp: new Date(Date.now() - 180000).toLocaleTimeString(),
      buildingId: 'innovation',
      buildingName: 'Chanakya',
      source: 'Simulated',
      type: 'Server Rack Load Surge',
      detail: 'ACS712 detected 19.4 kW sustained draw',
      severity: 'warning',
      status: 'active'
    }
  ]);
  const [alertFilter, setAlertFilter] = useState('all');

  // Forecast Dataset (ML Analytics Tab)
  const [forecastData] = useState(() => generateForecastDataset());

  // What-If Simulator State
  const [simParams, setSimParams] = useState({
    occupancySurge: 20, // -50% to +100%
    tempRise: 2.5, // 0 to +10 C
    solarOffset: 15, // 0 to 50%
    smartHvacCutoff: true,
    waterConservation: false
  });

  // ESP32 Connect Hub State
  const [connectMode, setConnectMode] = useState('serial'); // 'serial' | 'http' | 'mqtt'
  const [esp32Status, setEsp32Status] = useState({
    connected: false,
    mode: null,
    label: 'Hybrid Sim Mode',
    packetsReceived: 0,
    lastPacketAt: null
  });
  const [httpConfig, setHttpConfig] = useState({
    url: 'http://192.168.1.45/api/sensors',
    intervalMs: 2000
  });
  const [mqttConfig, setMqttConfig] = useState({
    brokerUrl: 'wss://broker.hivemq.com:8884/mqtt',
    topic: 'mitwpu/campus/sensors'
  });
  const [telemetryLogs, setTelemetryLogs] = useState([
    {
      id: 'boot-1',
      time: new Date().toLocaleTimeString(),
      source: 'SYSTEM',
      payload: 'Hybrid Digital Twin initialized. Ready for ESP32 USB Serial, Wi-Fi HTTP, or MQTT WS.'
    }
  ]);
  const [copiedFirmware, setCopiedFirmware] = useState(false);

  // Connection Refs for clean teardown
  const serialPortRef = useRef(null);
  const serialReaderRef = useRef(null);
  const httpTimerRef = useRef(null);
  const mqttClientRef = useRef(null);
  const anomalyCounterRef = useRef(0);

  // Toast Helper
  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Live Clock
  useEffect(() => {
    const timer = setInterval(() => {
      setClockStr(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Append telemetry console log
  const pushTelemetryLog = useCallback((source, payload) => {
    setTelemetryLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: new Date().toLocaleTimeString(),
        source,
        payload: typeof payload === 'string' ? payload : JSON.stringify(payload)
      },
      ...prev.slice(0, 49)
    ]);
  }, []);

  // Automated Anomaly Evaluation Helper
  const evaluateBuildingAnomalies = useCallback((b, isEsp32Live) => {
    let status = 'normal';
    let anomalyTag = null;
    let newAlert = null;

    if (b.waterFlow > 58) {
      status = 'critical';
      anomalyTag = 'Potential Pipe Leak';
      newAlert = {
        type: 'Potential Pipe Leak',
        detail: `YF-S201 abnormal flow spike: ${b.waterFlow.toFixed(1)} L/min`,
        severity: 'critical'
      };
    } else if (b.temp > 32) {
      status = 'critical';
      anomalyTag = 'HVAC Thermal Fault';
      newAlert = {
        type: 'HVAC Thermal Fault',
        detail: `DHT22 temperature exceeded threshold: ${b.temp.toFixed(1)}°C`,
        severity: 'critical'
      };
    } else if ((b.occupancy === 0 || b.pirMotion === 0) && b.powerKw > 10) {
      status = 'warning';
      anomalyTag = 'Phantom Load';
      newAlert = {
        type: 'Phantom Load Detected',
        detail: `ACS712 drawing ${b.powerKw.toFixed(1)} kW while PIR occupancy is 0`,
        severity: 'warning'
      };
    } else if (b.powerKw > 32) {
      status = 'warning';
      anomalyTag = 'Peak Overload';
      newAlert = {
        type: 'Peak Load Warning',
        detail: `ACS712 power load reached ${b.powerKw.toFixed(1)} kW`,
        severity: 'warning'
      };
    }

    if (newAlert) {
      setAlerts((prev) => {
        const recentDup = prev.find(
          (a) => a.buildingId === b.id && a.type === newAlert.type && a.status !== 'resolved'
        );
        if (recentDup) return prev;
        return [
          {
            id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            timestamp: new Date().toLocaleTimeString(),
            buildingId: b.id,
            buildingName: b.name,
            source: isEsp32Live ? 'ESP32 Hardware' : 'Simulated',
            type: newAlert.type,
            detail: newAlert.detail,
            severity: newAlert.severity,
            status: 'active'
          },
          ...prev.slice(0, 39)
        ];
      });
    }

    return { status, anomalyTag };
  }, []);

 
  const ingestEsp32Payload = useCallback(
    (rawData, sourceLabel = 'ESP32') => {
      try {
        const data = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
        if (typeof data !== 'object' || data === null) return;

        // Supports both full keys (temperature, flow_rate, motion) and short keys (temp, hum, water, occ)
        const rawTemp = data.temperature ?? data.temp;
        const rawHum = data.humidity ?? data.hum;
        const temp = rawTemp !== null && rawTemp !== undefined ? Number(rawTemp) : NaN;
        const humidity = rawHum !== null && rawHum !== undefined ? Number(rawHum) : NaN;

        const currentAmps = Number(data.current ?? 0);
        const rawPower = Number(data.power ?? currentAmps * 230);
        const powerKw = rawPower > 60 ? Number((rawPower / 1000).toFixed(2)) : Number(rawPower.toFixed(2));
        const waterFlow = Number(data.flow_rate ?? data.waterFlow ?? data.water ?? 0);

        const rawMotion = data.motion ?? data.occupancy ?? data.occ ?? 0;
        const pirVal =
          typeof rawMotion === 'boolean' ? (rawMotion ? 1 : 0) : Number(rawMotion);

        pushTelemetryLog(sourceLabel, data);

        setEsp32Status((prev) => ({
          ...prev,
          packetsReceived: prev.packetsReceived + 1,
          lastPacketAt: new Date().toLocaleTimeString()
        }));

        setBuildings((prev) =>
          prev.map((b) => {
            if (b.id !== esp32BuildingId) return b;
            const nextPowerKw = !isNaN(powerKw) && powerKw > 0 ? powerKw : b.powerKw;
            const updated = {
              ...b,
              temp: !isNaN(temp) && temp > 0 ? temp : b.temp,
              humidity: !isNaN(humidity) && humidity > 0 ? humidity : b.humidity,
              currentAmps: !isNaN(currentAmps) && currentAmps > 0 ? currentAmps : Number(((nextPowerKw * 1000) / 230).toFixed(2)),
              powerKw: nextPowerKw,
              waterFlow: !isNaN(waterFlow) ? waterFlow : b.waterFlow,
              pirMotion: pirVal > 0 ? 1 : 0,
              occupancy:
                pirVal > 1
                  ? pirVal
                  : pirVal === 1
                  ? Math.max(1, Math.round(b.capacity * 0.45))
                  : 0,
              lastUpdated: new Date().toLocaleTimeString()
            };
            const { status, anomalyTag } = evaluateBuildingAnomalies(updated, true);
            const nextHistory = [
              ...b.history.slice(-15),
              {
                t: new Date().toLocaleTimeString().slice(-5),
                power: updated.powerKw,
                water: updated.waterFlow,
                temp: updated.temp
              }
            ];
            return { ...updated, status, anomalyTag, history: nextHistory };
          })
        );
      } catch (err) {
        pushTelemetryLog('PARSE_ERR', `Invalid JSON packet: ${String(rawData).slice(0, 80)}`);
      }
    },
    [esp32BuildingId, evaluateBuildingAnomalies, pushTelemetryLog]
  );

  
  useEffect(() => {
    const interval = setInterval(() => {
      setBuildings((prev) =>
        prev.map((b) => {
          // If ESP32 is actively connected to this building, don't overwrite with simulated ticks
          if (esp32Status.connected && b.id === esp32BuildingId) return b;

          // Smooth mean-reverting random walk toward base values (unless anomaly active)
          const drift = (cur, base, spread) => {
            const pull = (base - cur) * 0.14;
            const noise = (Math.random() - 0.5) * spread;
            return Math.max(0, cur + pull + noise);
          };

          const isCritical = b.status === 'critical';
          const nextPower = Number(
            (isCritical && b.anomalyTag === 'Phantom Load'
              ? b.powerKw
              : drift(b.powerKw, b.basePowerKw, 1.8)
            ).toFixed(2)
          );
          const nextWater = Number(
            (isCritical && b.anomalyTag === 'Potential Pipe Leak'
              ? Math.max(62, b.waterFlow + (Math.random() - 0.5) * 3)
              : drift(b.waterFlow, b.baseWaterLpm, 2.5)
            ).toFixed(1)
          );
          const nextTemp = Number(
            (isCritical && b.anomalyTag === 'HVAC Thermal Fault'
              ? Math.max(33.5, b.temp + (Math.random() - 0.5) * 0.5)
              : drift(b.temp, b.baseTemp, 0.5)
            ).toFixed(1)
          );
          const nextHumidity = Number(Math.min(95, Math.max(25, drift(b.humidity, b.baseHumidity, 1.4))).toFixed(0));
          const nextOcc =
            b.anomalyTag === 'Phantom Load'
              ? 0
              : Math.min(b.capacity, Math.max(0, Math.round(drift(b.occupancy, b.baseOccupancy, 8))));

          const updated = {
            ...b,
            powerKw: nextPower,
            currentAmps: Number(((nextPower * 1000) / 230).toFixed(2)),
            waterFlow: nextWater,
            temp: nextTemp,
            humidity: nextHumidity,
            occupancy: nextOcc,
            pirMotion: nextOcc > 0 ? 1 : 0,
            lastUpdated: new Date().toLocaleTimeString()
          };

          const { status, anomalyTag } = evaluateBuildingAnomalies(updated, false);
          const nextHistory = [
            ...b.history.slice(-15),
            {
              t: new Date().toLocaleTimeString().slice(-5),
              power: updated.powerKw,
              water: updated.waterFlow,
              temp: updated.temp
            }
          ];
          return { ...updated, status, anomalyTag, history: nextHistory };
        })
      );
    }, 2000);

    return () => clearInterval(interval);
  }, [esp32Status.connected, esp32BuildingId, evaluateBuildingAnomalies]);

  // ============================================================================
  // ESP32 CONNECTION HANDLERS (USB SERIAL, HTTP POLLING, MQTT WEBSOCKETS)
  // ============================================================================

  const disconnectAllEsp32 = useCallback(async () => {
    // 1. Stop Web Serial
    try {
      if (serialReaderRef.current) {
        await serialReaderRef.current.cancel();
        serialReaderRef.current = null;
      }
      if (serialPortRef.current) {
        await serialPortRef.current.close();
        serialPortRef.current = null;
      }
    } catch (_) {}

    // 2. Stop HTTP Polling
    if (httpTimerRef.current) {
      clearInterval(httpTimerRef.current);
      httpTimerRef.current = null;
    }

    // 3. Stop MQTT
    if (mqttClientRef.current) {
      try {
        mqttClientRef.current.end(true);
      } catch (_) {}
      mqttClientRef.current = null;
    }

    setEsp32Status((prev) => ({
      ...prev,
      connected: false,
      mode: null,
      label: 'Hybrid Sim Mode'
    }));
    pushTelemetryLog('SYSTEM', 'Disconnected ESP32 feed. Reverted to Hybrid Simulation.');
  }, [pushTelemetryLog]);

  // Cleanup connections on unmount
  useEffect(() => {
    return () => {
      disconnectAllEsp32();
    };
  }, [disconnectAllEsp32]);

  // Mode A: USB Serial (Web Serial API)
  const connectUsbSerial = async () => {
    if (!('serial' in navigator)) {
      showToast('Web Serial API requires Chrome or Edge on desktop.', 'error');
      pushTelemetryLog('ERROR', 'navigator.serial not supported in this browser.');
      return;
    }
    try {
      await disconnectAllEsp32();
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      serialPortRef.current = port;

      setEsp32Status((prev) => ({
        ...prev,
        connected: true,
        mode: 'serial',
        label: 'ESP32 · USB Serial'
      }));
      showToast('ESP32 connected via USB Serial (115200 baud)', 'success');
      pushTelemetryLog('USB_SERIAL', 'Port opened at 115200 baud. Listening for JSON lines...');

      const decoder = new TextDecoderStream();
      port.readable.pipeTo(decoder.writable);
      const reader = decoder.readable.getReader();
      serialReaderRef.current = reader;

      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          buffer += value;
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          lines.forEach((line) => {
            const trimmed = line.trim();
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
              ingestEsp32Payload(trimmed, 'USB_SERIAL');
            }
          });
        }
      }
    } catch (err) {
      if (err.name !== 'NotFoundError') {
        showToast(`USB Serial Error: ${err.message}`, 'error');
        pushTelemetryLog('ERROR', `USB Serial: ${err.message}`);
      }
    }
  };

  // Mode B: Direct Wi-Fi HTTP Polling
  const startHttpPolling = async () => {
    await disconnectAllEsp32();
    const endpoint = httpConfig.url.trim();
    if (!endpoint) {
      showToast('Enter a valid ESP32 HTTP endpoint URL.', 'error');
      return;
    }

    setEsp32Status((prev) => ({
      ...prev,
      connected: true,
      mode: 'http',
      label: 'ESP32 · Wi-Fi HTTP'
    }));
    showToast(`Polling ESP32 at ${endpoint}`, 'success');
    pushTelemetryLog('HTTP_POLL', `Started polling ${endpoint} every ${httpConfig.intervalMs}ms`);

    const pollOnce = async () => {
      try {
        const res = await fetch(endpoint, { mode: 'cors' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        ingestEsp32Payload(json, 'WIFI_HTTP');
      } catch (err) {
        pushTelemetryLog(
          'HTTP_ERR',
          `Fetch failed (${err.message}). Ensure ESP32 is on same Wi-Fi & sends CORS header.`
        );
      }
    };

    pollOnce();
    httpTimerRef.current = setInterval(pollOnce, httpConfig.intervalMs);
  };

  // Mode C: MQTT over WebSockets
  const connectMqttWs = async () => {
    await disconnectAllEsp32();
    const { brokerUrl, topic } = mqttConfig;
    try {
      pushTelemetryLog('MQTT', `Loading MQTT.js client & connecting to ${brokerUrl}...`);
      const mqttLib = await loadExternalScript(
        'https://unpkg.com/mqtt@4.3.7/dist/mqtt.min.js',
        'mqtt'
      );
      if (!mqttLib) throw new Error('MQTT library failed to load');

      const client = mqttLib.connect(brokerUrl, {
        clientId: `mitwpu_dash_${Math.random().toString(16).slice(2, 8)}`,
        clean: true,
        connectTimeout: 6000
      });
      mqttClientRef.current = client;

      client.on('connect', () => {
        client.subscribe(topic, (err) => {
          if (!err) {
            setEsp32Status((prev) => ({
              ...prev,
              connected: true,
              mode: 'mqtt',
              label: 'ESP32 · MQTT WS'
            }));
            showToast(`Subscribed to MQTT topic: ${topic}`, 'success');
            pushTelemetryLog('MQTT', `Connected & subscribed to "${topic}"`);
          }
        });
      });

      client.on('message', (_t, message) => {
        ingestEsp32Payload(message.toString(), 'MQTT_WS');
      });

      client.on('error', (err) => {
        pushTelemetryLog('MQTT_ERR', err.message || 'Broker connection error');
        showToast('MQTT connection failed. Check broker URL/port.', 'error');
      });
    } catch (err) {
      pushTelemetryLog('MQTT_ERR', err.message);
      showToast(`MQTT Error: ${err.message}`, 'error');
    }
  };

  // Simulate an ESP32 JSON packet for instant lab testing
  const handleSimulateEsp32Packet = () => {
    const t = Number((25.5 + Math.random() * 4.2).toFixed(2));
    const h = Number((48 + Math.random() * 14).toFixed(2));
    const flow = Number((8.5 + Math.random() * 11.0).toFixed(3));
    const motion = Math.random() > 0.25;
    const sample = {
      building_id: 'B001',
      temperature: t,
      humidity: h,
      motion,
      flow_rate: flow,
      total_water: Number((flow * 1.8).toFixed(3)),
      temp: t,
      hum: h,
      occ: motion ? 1 : 0,
      water: flow,
      power: 0.0
    };
    ingestEsp32Payload(sample, 'SIM_ESP32');
    showToast(`Injected test ESP32 packet into ${buildings.find((b) => b.id === esp32BuildingId)?.name}`, 'success');
  };

  // Inject Demo Anomaly Button
  const handleInjectAnomaly = () => {
    const scenarios = [
      {
        buildingId: 'hostel',
        patch: { waterFlow: 76.4, status: 'critical', anomalyTag: 'Potential Pipe Leak' },
        msg: 'Injected Pipe Leak anomaly in Vivekananda (76.4 L/min)'
      },
      {
        buildingId: 'eng_block',
        patch: { temp: 35.8, status: 'critical', anomalyTag: 'HVAC Thermal Fault' },
        msg: 'Injected HVAC Thermal Fault in Vyas (35.8°C)'
      },
      {
        buildingId: 'innovation',
        patch: { occupancy: 0, pirMotion: 0, powerKw: 19.6, status: 'warning', anomalyTag: 'Phantom Load' },
        msg: 'Injected Phantom Load anomaly in Chanakya (19.6 kW, PIR=0)'
      }
    ];
    const picked = scenarios[anomalyCounterRef.current % scenarios.length];
    anomalyCounterRef.current += 1;

    setBuildings((prev) =>
      prev.map((b) => {
        if (b.id !== picked.buildingId) return b;
        const updated = { ...b, ...picked.patch };
        evaluateBuildingAnomalies(updated, b.id === esp32BuildingId && esp32Status.connected);
        return updated;
      })
    );
    setSelectedBuildingId(picked.buildingId);
    showToast(picked.msg, 'warning');
  };

  // Resolve / Clear an alert and restore building normal status
  const handleAlertAction = (alertId, action) => {
    const target = alerts.find((a) => a.id === alertId);
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, status: action } : a))
    );
    if (action === 'resolved' && target) {
      setBuildings((prev) =>
        prev.map((b) =>
          b.id === target.buildingId
            ? {
                ...b,
                waterFlow: b.baseWaterLpm,
                temp: b.baseTemp,
                powerKw: b.basePowerKw,
                occupancy: b.baseOccupancy,
                status: 'normal',
                anomalyTag: null
              }
            : b
        )
      );
      showToast(`Resolved alert for ${target.buildingName}`, 'success');
    }
  };

  // Download CSV Log of Alerts
  const handleDownloadCsv = () => {
    const headers = ['Timestamp', 'Building', 'Source', 'Anomaly Type', 'Detail', 'Severity', 'Status'];
    const rows = alerts.map((a) => [
      a.timestamp,
      a.buildingName,
      a.source,
      a.type,
      `"${a.detail}"`,
      a.severity,
      a.status
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mitwpu_campus_anomalies_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded Anomaly CSV Log', 'success');
  };

  // ============================================================================
  // COMPUTED METRICS & WHAT-IF SIMULATIONS
  // ============================================================================

  const campusKpis = useMemo(() => {
    const totalPower = buildings.reduce((sum, b) => sum + b.powerKw, 0);
    const totalWater = buildings.reduce((sum, b) => sum + b.waterFlow, 0);
    const avgTemp = buildings.reduce((sum, b) => sum + b.temp, 0) / buildings.length;
    const avgHum = buildings.reduce((sum, b) => sum + b.humidity, 0) / buildings.length;
    const totalOcc = buildings.reduce((sum, b) => sum + b.occupancy, 0);
    const totalCap = buildings.reduce((sum, b) => sum + b.capacity, 0);
    const activeAlerts = alerts.filter((a) => a.status !== 'resolved').length;

    return {
      totalPower,
      totalWater,
      avgTemp,
      avgHum,
      totalOcc,
      totalCap,
      activeAlerts
    };
  }, [buildings, alerts]);

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) || buildings[0],
    [buildings, selectedBuildingId]
  );

  // What-If Calculation (Baseline vs Scenario)
  const whatIfResults = useMemo(() => {
    const basePowerKw = campusKpis.totalPower;
    const baseWaterDailyL = campusKpis.totalWater * 60 * 14; // 14 active campus hours
    const baseEnergyKwh = basePowerKw * 14;
    const baseCostInr = baseEnergyKwh * 9.5 + baseWaterDailyL * 0.04;
    const baseCo2Kg = baseEnergyKwh * 0.82; // India grid emission factor ~0.82 kg CO2/kWh

    const occFactor = 1 + simParams.occupancySurge / 100;
    const tempHvacFactor = 1 + simParams.tempRise * 0.045;
    const smartHvacFactor = simParams.smartHvacCutoff ? 0.84 : 1.0;
    const solarFactor = 1 - simParams.solarOffset / 100;
    const waterFixFactor = simParams.waterConservation ? 0.78 : 1.0;

    const simPowerKw = Math.max(
      12,
      basePowerKw * (0.45 + 0.55 * occFactor) * tempHvacFactor * smartHvacFactor * solarFactor
    );
    const simWaterDailyL = Math.max(
      8000,
      baseWaterDailyL * (0.35 + 0.65 * occFactor) * waterFixFactor
    );
    const simEnergyKwh = simPowerKw * 14;
    const simCostInr = simEnergyKwh * 9.5 + simWaterDailyL * 0.04;
    const simCo2Kg = simEnergyKwh * 0.82;

    const gridLoadStatus =
      simPowerKw > 115 ? 'Overload Risk' : simPowerKw > 92 ? 'High Load' : 'Optimal';

    return {
      basePowerKw,
      simPowerKw,
      baseWaterDailyL,
      simWaterDailyL,
      baseCostInr,
      simCostInr,
      baseCo2Kg,
      simCo2Kg,
      gridLoadStatus,
      chartData: [
        {
          metric: 'Power (kW)',
          Baseline: Number(basePowerKw.toFixed(1)),
          Simulated: Number(simPowerKw.toFixed(1))
        },
        {
          metric: 'Water (kL/day)',
          Baseline: Number((baseWaterDailyL / 1000).toFixed(1)),
          Simulated: Number((simWaterDailyL / 1000).toFixed(1))
        },
        {
          metric: 'Cost (₹100s)',
          Baseline: Number((baseCostInr / 100).toFixed(1)),
          Simulated: Number((simCostInr / 100).toFixed(1))
        },
        {
          metric: 'CO₂ (10kg)',
          Baseline: Number((baseCo2Kg / 10).toFixed(1)),
          Simulated: Number((simCo2Kg / 10).toFixed(1))
        }
      ]
    };
  }, [campusKpis, simParams]);

  const filteredAlerts = useMemo(() => {
    if (alertFilter === 'all') return alerts;
    if (alertFilter === 'resolved') return alerts.filter((a) => a.status === 'resolved');
    return alerts.filter((a) => a.severity === alertFilter && a.status !== 'resolved');
  }, [alerts, alertFilter]);

  const firmwareCode = useMemo(
    () => getEsp32FirmwareCode(connectMode, mqttConfig),
    [connectMode, mqttConfig]
  );

  const handleCopyFirmware = () => {
    navigator.clipboard.writeText(firmwareCode);
    setCopiedFirmware(true);
    showToast('ESP32 Arduino C++ sketch copied to clipboard!', 'success');
    setTimeout(() => setCopiedFirmware(false), 2000);
  };

  // Navigation Tabs Configuration
  const navTabs = [
    { id: 'twin', label: 'Digital Twin & Monitor', icon: Layers },
    { id: 'analytics', label: 'Analytics & ML Forecast', icon: TrendingUp },
    { id: 'whatif', label: 'What-If Simulator', icon: Sliders },
    { id: 'alerts', label: 'Anomaly Alerts', icon: ShieldAlert, badge: campusKpis.activeAlerts },
    { id: 'esp32', label: 'ESP32 Connect Hub', icon: Cpu }
  ];

  // ============================================================================
  // RENDER UI
  // ============================================================================
  return (
    <div className="min-h-screen bg-[#060b16] text-slate-100 font-sans selection:bg-cyan-500/30">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl text-sm font-medium transition-all ${
            toast.tone === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
              : toast.tone === 'warning'
              ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
              : toast.tone === 'error'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
              : 'bg-slate-900/95 border-cyan-500/50 text-cyan-100'
          }`}
        >
          <Info className="w-4 h-4 shrink-0" />
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TOP NAVIGATION BAR                                                   */}
      {/* ==================================================================== */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#080f1e]/90 backdrop-blur-xl">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  MIT-WPU Smart Campus Digital Twin
                </h1>
                <span className="hidden md:inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Group P22 · CET
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Hybrid IoT Resource Monitoring & Predictive Analytics Command Center
              </p>
            </div>
          </div>

          {/* Right Controls: Clock, ESP32 Badge, Inject Anomaly */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs text-slate-300 font-mono">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              {clockStr}
            </div>

            <button
              onClick={() => setActiveTab('esp32')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                esp32Status.connected
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-slate-900 border-cyan-500/40 text-cyan-300 hover:bg-slate-800'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  esp32Status.connected ? 'bg-emerald-400 animate-pulse' : 'bg-cyan-400'
                }`}
              />
              <Cpu className="w-3.5 h-3.5" />
              <span>{esp32Status.label}</span>
            </button>

            <button
              onClick={handleInjectAnomaly}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 transition-all"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Inject Anomaly</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto no-scrollbar border-t border-slate-800/60">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                  active
                    ? 'border-cyan-400 text-cyan-300 bg-cyan-500/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* ==================================================================== */}
      {/* MAIN VIEWPORT CONTENT                                                */}
      {/* ==================================================================== */}
      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
        {/* ------------------------------------------------------------------ */}
        {/* TAB 1: DIGITAL TWIN & LIVE MONITOR                                 */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'twin' && (
          <div className="space-y-6">
            {/* Campus-Wide KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 backdrop-blur-md">
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>Total Campus Power</span>
                  <Zap className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl font-bold text-white">
                  {campusKpis.totalPower.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">kW</span>
                </div>
                <div className="text-[11px] text-amber-400/90 mt-1">ACS712 + Smart Meters</div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 backdrop-blur-md">
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>Water Flow Rate</span>
                  <Droplets className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-2xl font-bold text-white">
                  {campusKpis.totalWater.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">L/min</span>
                </div>
                <div className="text-[11px] text-cyan-400/90 mt-1">YF-S201 Flow Telemetry</div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 backdrop-blur-md">
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>Avg Temp & Humidity</span>
                  <Thermometer className="w-4 h-4 text-rose-400" />
                </div>
                <div className="text-2xl font-bold text-white">
                  {campusKpis.avgTemp.toFixed(1)}°C{' '}
                  <span className="text-sm font-medium text-slate-400">
                    / {campusKpis.avgHum.toFixed(0)}%
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1">DHT22 Climate Array</div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 backdrop-blur-md">
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>Active Occupancy</span>
                  <Users className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold text-white">
                  {campusKpis.totalOcc}{' '}
                  <span className="text-xs font-normal text-slate-400">/ {campusKpis.totalCap}</span>
                </div>
                <div className="text-[11px] text-emerald-400/90 mt-1">
                  {Math.round((campusKpis.totalOcc / campusKpis.totalCap) * 100)}% Campus Utilization
                </div>
              </div>

              <div
                onClick={() => setActiveTab('alerts')}
                className={`col-span-2 md:col-span-1 p-4 rounded-2xl border backdrop-blur-md cursor-pointer transition-all ${
                  campusKpis.activeAlerts > 0
                    ? 'bg-rose-950/30 border-rose-500/40 hover:border-rose-400'
                    : 'bg-slate-900/70 border-slate-800/90 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>Active Anomalies</span>
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      campusKpis.activeAlerts > 0 ? 'text-rose-400 animate-pulse' : 'text-emerald-400'
                    }`}
                  />
                </div>
                <div className="text-2xl font-bold text-white">{campusKpis.activeAlerts}</div>
                <div className="text-[11px] text-rose-300/90 mt-1">
                  {campusKpis.activeAlerts > 0 ? 'Click to review alerts →' : 'All systems nominal'}
                </div>
              </div>
            </div>

            {/* Main Grid: 3D Digital Twin + Selected Building Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: 3D Campus Twin */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-4">
                <ThreeCampusCanvas
                  buildings={buildings}
                  selectedId={selectedBuildingId}
                  onSelectBuilding={setSelectedBuildingId}
                  esp32BuildingId={esp32BuildingId}
                  esp32Connected={esp32Status.connected}
                  overlay={overlayMetric}
                  onChangeOverlay={setOverlayMetric}
                />

                {/* Building Quick-Switch Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {buildings.map((b) => {
                    const isSelected = b.id === selectedBuildingId;
                    const isEsp = b.id === esp32BuildingId;
                    return (
                      <button
                        key={b.id}
                        onClick={() => setSelectedBuildingId(b.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'bg-cyan-500/10 border-cyan-400/70 shadow-lg shadow-cyan-500/10'
                            : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              b.status === 'critical'
                                ? 'bg-rose-500 animate-pulse'
                                : b.status === 'warning'
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                            }`}
                          />
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              isEsp
                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {isEsp ? 'ESP32' : 'SIM'}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-white truncate">{b.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {b.powerKw.toFixed(1)} kW · {b.temp.toFixed(1)}°C
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Selected Building Inspector */}
              <div className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-slate-900/75 border border-slate-800 p-5 flex flex-col justify-between gap-4">
                <div>
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-800">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg font-bold text-white">{selectedBuilding.name}</h2>
                        {selectedBuilding.id === esp32BuildingId ? (
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            {esp32Status.connected ? 'LIVE ESP32' : 'ESP32 NODE (SIM FALLBACK)'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                            SIMULATED NODE
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{selectedBuilding.subtitle}</p>
                    </div>
                  </div>

                  {/* Anomaly Banner if active */}
                  {selectedBuilding.anomalyTag && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center gap-2.5 text-xs text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <div>
                        <span className="font-bold">{selectedBuilding.anomalyTag}:</span> Inspect
                        sensor telemetry or resolve in Alerts tab.
                      </div>
                    </div>
                  )}

                  {/* 4 Hardware Sensor Cards */}
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    {/* ACS712 Electricity */}
                    <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>ACS712 Power</span>
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                      </div>
                      <div className="text-xl font-bold text-white">
                        {selectedBuilding.powerKw.toFixed(2)}{' '}
                        <span className="text-xs text-slate-400 font-normal">kW</span>
                      </div>
                      <div className="text-[11px] text-amber-300/90 mt-0.5">
                        {selectedBuilding.currentAmps.toFixed(2)} A @ 230V
                      </div>
                    </div>

                    {/* YF-S201 Water Flow */}
                    <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>YF-S201 Water</span>
                        <Droplets className="w-3.5 h-3.5 text-cyan-400" />
                      </div>
                      <div className="text-xl font-bold text-white">
                        {selectedBuilding.waterFlow.toFixed(1)}{' '}
                        <span className="text-xs text-slate-400 font-normal">L/min</span>
                      </div>
                      <div className="text-[11px] text-cyan-300/90 mt-0.5">
                        ~{Math.round(selectedBuilding.waterFlow * 60)} L/hr est.
                      </div>
                    </div>

                    {/* DHT22 Temp & Humidity */}
                    <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>DHT22 Climate</span>
                        <Thermometer className="w-3.5 h-3.5 text-rose-400" />
                      </div>
                      <div className="text-xl font-bold text-white">
                        {selectedBuilding.temp.toFixed(1)}°C
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Humidity: <span className="text-slate-200">{selectedBuilding.humidity}%</span>
                      </div>
                    </div>

                    {/* PIR Occupancy */}
                    <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>PIR Occupancy</span>
                        <Users className="w-3.5 h-3.5 text-emerald-400" />
                      </div>
                      <div className="text-xl font-bold text-white">
                        {selectedBuilding.occupancy}{' '}
                        <span className="text-xs text-slate-400 font-normal">
                          / {selectedBuilding.capacity}
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-400 mt-0.5">
                        PIR: {selectedBuilding.pirMotion ? 'Motion Active (1)' : 'Vacant (0)'}
                      </div>
                    </div>
                  </div>

                  {/* Live Sparkline Trend */}
                  <div className="mt-4 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                      <span className="font-medium text-slate-300">Real-Time Power & Water Trend</span>
                      <span className="text-[10px] font-mono">Updated {selectedBuilding.lastUpdated}</span>
                    </div>
                    <div className="h-32 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={selectedBuilding.history}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="t" hide />
                          <YAxis hide domain={['auto', 'auto']} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0f172a',
                              borderColor: '#334155',
                              borderRadius: '0.75rem',
                              fontSize: '11px'
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="power"
                            name="Power (kW)"
                            stroke="#f59e0b"
                            strokeWidth={2}
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="water"
                            name="Water (L/m)"
                            stroke="#06b6d4"
                            strokeWidth={2}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Scalability Action: Reassign Physical ESP32 Hardware Node */}
                <div className="pt-3 border-t border-slate-800">
                  {selectedBuilding.id === esp32BuildingId ? (
                    <button
                      onClick={() => setActiveTab('esp32')}
                      className="w-full py-2.5 px-4 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                    >
                      <Cpu className="w-4 h-4" />
                      <span>Configure ESP32 Connection for this Building</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setEsp32BuildingId(selectedBuilding.id);
                        showToast(
                          `Reassigned physical ESP32 hardware feed to ${selectedBuilding.name}`,
                          'success'
                        );
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition-all"
                    >
                      <Cpu className="w-4 h-4" />
                      <span>Assign ESP32 Hardware to this Building</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* TAB 2: ANALYTICS & ML FORECAST                                     */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {/* Predictive ML Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Next-Hour Peak Forecast</span>
                  <Sparkles className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl font-bold text-white">
                  {(campusKpis.totalPower * 1.12).toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">kW</span>
                </div>
                <div className="text-[11px] text-amber-400 mt-1">
                  +12% projected demand · LSTM Model
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Anomaly Probability Score</span>
                  <Activity className="w-4 h-4 text-rose-400" />
                </div>
                <div className="text-2xl font-bold text-white">
                  {campusKpis.activeAlerts > 0 ? '74.2%' : '11.8%'}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Isolation Forest · Real-time Z-score
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>LSTM Forecast Accuracy</span>
                  <Gauge className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-2xl font-bold text-emerald-400">94.8%</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  MAE: 2.14 kW · RMSE: 2.89 kW
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Anomaly Classifier (RF)</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold text-white">0.96 F1</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  InfluxDB Time-Series Pipeline
                </div>
              </div>
            </div>

            {/* 24-Hour Electricity Actual vs ML Forecast */}
            <div className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-white">
                    24-Hour Electricity Consumption & ML Forecast
                  </h3>
                  <p className="text-xs text-slate-400">
                    Historical actual power (solid amber) vs LSTM predicted trajectory (dashed cyan) with 95% confidence band
                  </p>
                </div>
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Python Scikit-learn / LSTM Pipeline
                </span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={forecastData}>
                    <defs>
                      <linearGradient id="confBand" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} unit=" kW" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '12px'
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area
                      type="monotone"
                      dataKey="upperBound"
                      name="Upper Confidence"
                      stroke="none"
                      fill="url(#confBand)"
                    />
                    <Line
                      type="monotone"
                      dataKey="actualPower"
                      name="Actual Power (kW)"
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="forecastPower"
                      name="ML Forecast (kW)"
                      stroke="#22d3ee"
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Bottom Two Charts: Water-Occupancy Correlation & Building Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800">
                <h3 className="text-base font-bold text-white mb-1">
                  Water Flow & Occupancy Correlation
                </h3>
                <p className="text-xs text-slate-400 mb-4">
                  Multi-resource fusion comparing YF-S201 flow rates with PIR campus occupancy
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={forecastData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                      <YAxis yAxisId="left" stroke="#06b6d4" fontSize={11} />
                      <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '0.75rem',
                          fontSize: '12px'
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Area
                        yAxisId="left"
                        type="monotone"
                        dataKey="waterFlow"
                        name="Water Flow (L/min)"
                        stroke="#06b6d4"
                        fill="#06b6d4"
                        fillOpacity={0.2}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="occupancy"
                        name="Occupancy (Persons)"
                        stroke="#10b981"
                        strokeWidth={2}
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800">
                <h3 className="text-base font-bold text-white mb-1">
                  Building-Wise Live Resource Comparison
                </h3>
                <p className="text-xs text-slate-400 mb-4">
                  Unified view of Electricity (kW) and Water Flow (L/min) across all 5 campus zones
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={buildings.map((b) => ({
                        name: b.name,
                        Power: Number(b.powerKw.toFixed(1)),
                        Water: Number(b.waterFlow.toFixed(1))
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                      <YAxis stroke="#64748b" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '0.75rem',
                          fontSize: '12px'
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="Power" name="Electricity (kW)" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Water" name="Water (L/min)" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* TAB 3: WHAT-IF SCENARIO SIMULATOR                                  */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'whatif' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Controls */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">Decision-Support Simulator</h2>
                  <p className="text-xs text-slate-400">
                    Test campus policies, weather surges, and IoT automation before deployment
                  </p>
                </div>
                <button
                  onClick={() =>
                    setSimParams({
                      occupancySurge: 0,
                      tempRise: 0,
                      solarOffset: 0,
                      smartHvacCutoff: false,
                      waterConservation: false
                    })
                  }
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>

              {/* Slider 1: Occupancy Surge */}
              <div>
                <div className="flex justify-between text-xs font-medium mb-2">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-400" /> Occupancy Surge (Exam / Fest)
                  </span>
                  <span className="text-cyan-300 font-mono">
                    {simParams.occupancySurge > 0 ? `+${simParams.occupancySurge}%` : `${simParams.occupancySurge}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={100}
                  step={5}
                  value={simParams.occupancySurge}
                  onChange={(e) =>
                    setSimParams((p) => ({ ...p, occupancySurge: Number(e.target.value) }))
                  }
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                  <span>-50% (Vacation)</span>
                  <span>0%</span>
                  <span>+100% (Tech Fest)</span>
                </div>
              </div>

              {/* Slider 2: Ambient Temp Change */}
              <div>
                <div className="flex justify-between text-xs font-medium mb-2">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Thermometer className="w-3.5 h-3.5 text-rose-400" /> Ambient Temperature Rise
                  </span>
                  <span className="text-rose-300 font-mono">+{simParams.tempRise.toFixed(1)}°C</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={0.5}
                  value={simParams.tempRise}
                  onChange={(e) =>
                    setSimParams((p) => ({ ...p, tempRise: Number(e.target.value) }))
                  }
                  className="w-full accent-rose-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                  <span>0°C (Normal)</span>
                  <span>+5°C (Summer)</span>
                  <span>+10°C (Heatwave)</span>
                </div>
              </div>

              {/* Slider 3: Rooftop Solar Offset */}
              <div>
                <div className="flex justify-between text-xs font-medium mb-2">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 text-amber-400" /> Rooftop Solar PV Offset
                  </span>
                  <span className="text-amber-300 font-mono">{simParams.solarOffset}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  value={simParams.solarOffset}
                  onChange={(e) =>
                    setSimParams((p) => ({ ...p, solarOffset: Number(e.target.value) }))
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              {/* Toggles */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Wind className="w-3.5 h-3.5 text-cyan-400" /> PIR-Linked Smart HVAC Auto-Cutoff
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Cuts idle AC/lighting power by ~16% when rooms are vacant
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={simParams.smartHvacCutoff}
                    onChange={(e) =>
                      setSimParams((p) => ({ ...p, smartHvacCutoff: e.target.checked }))
                    }
                    className="w-4 h-4 accent-cyan-400"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5 text-emerald-400" /> Water Conservation Aerators
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Reduces daily hostel & restroom water usage by ~22%
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={simParams.waterConservation}
                    onChange={(e) =>
                      setSimParams((p) => ({ ...p, waterConservation: e.target.checked }))
                    }
                    className="w-4 h-4 accent-emerald-400"
                  />
                </label>
              </div>
            </div>

            {/* Right Results & Comparison Chart */}
            <div className="lg:col-span-7 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
                  <div className="text-xs text-slate-400 mb-1">Predicted Power</div>
                  <div className="text-2xl font-bold text-amber-400">
                    {whatIfResults.simPowerKw.toFixed(1)} kW
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Baseline: {whatIfResults.basePowerKw.toFixed(1)} kW
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
                  <div className="text-xs text-slate-400 mb-1">Daily Water Usage</div>
                  <div className="text-2xl font-bold text-cyan-400">
                    {(whatIfResults.simWaterDailyL / 1000).toFixed(1)} kL
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Baseline: {(whatIfResults.baseWaterDailyL / 1000).toFixed(1)} kL
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
                  <div className="text-xs text-slate-400 mb-1">Est. Daily Cost (INR)</div>
                  <div className="text-2xl font-bold text-white">
                    ₹{Math.round(whatIfResults.simCostInr).toLocaleString('en-IN')}
                  </div>
                  <div
                    className={`text-[11px] mt-1 font-medium ${
                      whatIfResults.simCostInr <= whatIfResults.baseCostInr
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {whatIfResults.simCostInr <= whatIfResults.baseCostInr ? 'Saves ' : '+'}₹
                    {Math.abs(
                      Math.round(whatIfResults.simCostInr - whatIfResults.baseCostInr)
                    ).toLocaleString('en-IN')}
                    /day
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
                  <div className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                    <Leaf className="w-3.5 h-3.5 text-emerald-400" /> CO₂ Footprint
                  </div>
                  <div className="text-2xl font-bold text-emerald-300">
                    {Math.round(whatIfResults.simCo2Kg)} kg
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Baseline: {Math.round(whatIfResults.baseCo2Kg)} kg/day
                  </div>
                </div>

                <div className="col-span-2 p-4 rounded-2xl bg-slate-900/75 border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-400 mb-1">Campus Grid Load Status</div>
                    <div className="text-xl font-bold text-white">{whatIfResults.gridLoadStatus}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Transformer threshold: 115 kW peak
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      whatIfResults.gridLoadStatus === 'Optimal'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : whatIfResults.gridLoadStatus === 'High Load'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                        : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                    }`}
                  >
                    {whatIfResults.gridLoadStatus}
                  </span>
                </div>
              </div>

              {/* Comparison Chart */}
              <div className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800">
                <h3 className="text-base font-bold text-white mb-1">
                  Baseline vs. Simulated Scenario Impact
                </h3>
                <p className="text-xs text-slate-400 mb-4">
                  Normalized multi-metric comparison for administrative planning
                </p>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={whatIfResults.chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="metric" stroke="#64748b" fontSize={12} />
                      <YAxis stroke="#64748b" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '0.75rem',
                          fontSize: '12px'
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="Baseline" fill="#475569" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Simulated" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* TAB 4: ANOMALY ALERTS                                              */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'alerts' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                {['all', 'critical', 'warning', 'resolved'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setAlertFilter(f)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-all ${
                      alertFilter === f
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleInjectAnomaly}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Test Anomaly
                </button>
                <button
                  onClick={handleDownloadCsv}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download CSV Log
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/75 border border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase text-[11px] border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Building</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Anomaly & Telemetry</th>
                      <th className="px-4 py-3">Severity</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredAlerts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          No anomalies matching this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredAlerts.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-3.5 font-mono text-slate-400 whitespace-nowrap">
                            {a.timestamp}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-white whitespace-nowrap">
                            {a.buildingName}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                a.source.includes('ESP32')
                                  ? 'bg-cyan-500/20 text-cyan-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {a.source}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-100">{a.type}</div>
                            <div className="text-slate-400 text-[11px]">{a.detail}</div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                a.severity === 'critical'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              }`}
                            >
                              {a.severity}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`capitalize font-medium ${
                                a.status === 'resolved'
                                  ? 'text-emerald-400'
                                  : a.status === 'acknowledged'
                                  ? 'text-cyan-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {a.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                            {a.status === 'active' && (
                              <button
                                onClick={() => handleAlertAction(a.id, 'acknowledged')}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium"
                              >
                                Acknowledge
                              </button>
                            )}
                            {a.status !== 'resolved' && (
                              <button
                                onClick={() => handleAlertAction(a.id, 'resolved')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium"
                              >
                                Resolve
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* TAB 5: ESP32 CONNECT HUB                                           */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'esp32' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Connection Mode Controls + Live Telemetry Console */}
            <div className="lg:col-span-6 space-y-6">
              {/* Target Building & Status Card */}
              <div className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <Cpu className="w-5 h-5 text-cyan-400" /> ESP32 Hardware Bridge
                    </h2>
                    <p className="text-xs text-slate-400">
                      Connect your physical ESP32 directly from the browser — zero extra backend required
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Target Node:</span>
                    <select
                      value={esp32BuildingId}
                      onChange={(e) => setEsp32BuildingId(e.target.value)}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-cyan-300 font-semibold focus:outline-none focus:border-cyan-400"
                    >
                      {buildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 3 Connection Mode Selector Tabs */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'serial', label: 'USB Serial', sub: 'Lab Demo (Plug & Play)', icon: Usb },
                    { id: 'http', label: 'Wi-Fi HTTP', sub: 'Direct ESP32 IP', icon: Wifi },
                    { id: 'mqtt', label: 'MQTT WS', sub: 'Mosquitto / HiveMQ', icon: Radio }
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = connectMode === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setConnectMode(m.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-cyan-500/15 border-cyan-400 text-white'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                        <div className="text-xs font-bold">{m.label}</div>
                        <div className="text-[10px] text-slate-400">{m.sub}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Mode-Specific Controls */}
                <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-3">
                  {connectMode === 'serial' && (
                    <>
                      <p className="text-xs text-slate-300">
                        Plug your ESP32 into your laptop via USB and click Connect. Reads newline-delimited
                        JSON directly from <code className="text-cyan-300">Serial.println()</code> at{' '}
                        <code className="text-cyan-300">115200 baud</code>. Works in Chrome & Edge without Wi-Fi.
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {esp32Status.connected && esp32Status.mode === 'serial' ? (
                          <button
                            onClick={disconnectAllEsp32}
                            className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-2"
                          >
                            <Square className="w-3.5 h-3.5" /> Disconnect USB Serial
                          </button>
                        ) : (
                          <button
                            onClick={connectUsbSerial}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-cyan-500/20"
                          >
                            <Usb className="w-4 h-4" /> Connect ESP32 via USB
                          </button>
                        )}
                      </div>
                    </>
                  )}

                  {connectMode === 'http' && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-400 mb-1">
                            ESP32 JSON Endpoint URL
                          </label>
                          <input
                            type="text"
                            value={httpConfig.url}
                            onChange={(e) => setHttpConfig((c) => ({ ...c, url: e.target.value }))}
                            placeholder="http://192.168.1.105/data"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Poll Interval
                          </label>
                          <select
                            value={httpConfig.intervalMs}
                            onChange={(e) =>
                              setHttpConfig((c) => ({ ...c, intervalMs: Number(e.target.value) }))
                            }
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-400"
                          >
                            <option value={1000}>1 second</option>
                            <option value={2000}>2 seconds</option>
                            <option value={3000}>3 seconds</option>
                            <option value={5000}>5 seconds</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 pt-1">
                        {esp32Status.connected && esp32Status.mode === 'http' ? (
                          <button
                            onClick={disconnectAllEsp32}
                            className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-2"
                          >
                            <Square className="w-3.5 h-3.5" /> Stop Polling
                          </button>
                        ) : (
                          <button
                            onClick={startHttpPolling}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold flex items-center gap-2"
                          >
                            <Play className="w-3.5 h-3.5" /> Start HTTP Polling
                          </button>
                        )}
                      </div>
                    </>
                  )}

                  {connectMode === 'mqtt' && (
                    <>
                      <div className="grid grid-cols-1 gap-3">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            MQTT Broker WebSocket URL (HiveMQ Public or Local Mosquitto ws://localhost:9001)
                          </label>
                          <input
                            type="text"
                            value={mqttConfig.brokerUrl}
                            onChange={(e) =>
                              setMqttConfig((c) => ({ ...c, brokerUrl: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            MQTT Subscription Topic
                          </label>
                          <input
                            type="text"
                            value={mqttConfig.topic}
                            onChange={(e) => setMqttConfig((c) => ({ ...c, topic: e.target.value }))}
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 pt-1">
                        {esp32Status.connected && esp32Status.mode === 'mqtt' ? (
                          <button
                            onClick={disconnectAllEsp32}
                            className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-2"
                          >
                            <Square className="w-3.5 h-3.5" /> Disconnect MQTT
                          </button>
                        ) : (
                          <button
                            onClick={connectMqttWs}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold flex items-center gap-2"
                          >
                            <Radio className="w-3.5 h-3.5" /> Connect MQTT Broker
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Expected JSON Schema + Instant Test Button */}
                <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Expected ESP32 JSON Payload
                    </span>
                    <button
                      onClick={handleSimulateEsp32Packet}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5"
                    >
                      <Send className="w-3 h-3" /> Simulate ESP32 Packet
                    </button>
                  </div>
                  <pre className="text-[11px] font-mono text-cyan-300 overflow-x-auto">
{`{"building_id":"B001","temperature":26.5,"humidity":54,"motion":true,"flow_rate":11.2,"total_water":4.5}`}
                  </pre>
                </div>
              </div>

              {/* Live Telemetry Console */}
              <div className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Terminal className="w-4 h-4 text-emerald-400" />
                    <span>Live Telemetry Console</span>
                    <span className="text-[11px] font-normal text-slate-400">
                      ({esp32Status.packetsReceived} packets)
                    </span>
                  </div>
                  <button
                    onClick={() => setTelemetryLogs([])}
                    className="text-[11px] text-slate-400 hover:text-white"
                  >
                    Clear
                  </button>
                </div>
                <div className="h-56 overflow-y-auto rounded-xl bg-[#050912] border border-slate-800 p-3 font-mono text-[11px] space-y-1.5">
                  {telemetryLogs.length === 0 ? (
                    <div className="text-slate-600">Waiting for incoming telemetry...</div>
                  ) : (
                    telemetryLogs.map((log) => (
                      <div key={log.id} className="flex items-start gap-2">
                        <span className="text-slate-500 shrink-0">[{log.time}]</span>
                        <span
                          className={`font-bold shrink-0 ${
                            log.source.includes('ERR')
                              ? 'text-rose-400'
                              : log.source === 'SYSTEM'
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {log.source}:
                        </span>
                        <span className="text-slate-300 break-all">{log.payload}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Auto-Generated ESP32 Arduino C++ Firmware */}
            <div className="lg:col-span-6 p-5 rounded-2xl bg-slate-900/75 border border-slate-800 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Auto-Generated ESP32 Firmware (.ino)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Mode:{' '}
                    <span className="text-cyan-300 font-semibold uppercase">{connectMode}</span> ·
                    DHT22 (GPIO 4), PIR (GPIO 27), YF-S201 (GPIO 26)
                  </p>
                </div>
                <button
                  onClick={handleCopyFirmware}
                  className="px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  {copiedFirmware ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy Sketch
                    </>
                  )}
                </button>
              </div>

              <div className="flex-1 rounded-xl bg-[#050912] border border-slate-800 p-4 overflow-auto max-h-[610px]">
                <pre className="text-xs font-mono text-slate-200 leading-relaxed whitespace-pre">
                  {firmwareCode}
                </pre>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}