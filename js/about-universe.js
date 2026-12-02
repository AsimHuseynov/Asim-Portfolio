import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const system = document.querySelector(".planet-system");
const canvas = document.querySelector("#universe-canvas");
const resetButton = document.querySelector(".universe-reset-view");
const sceneStatus = document.querySelector(".universe-scene-status");
const profileTrigger = document.querySelector(".universe-profile__trigger");
const profileName = document.querySelector(".universe-profile__name");
const planetButtons = [...document.querySelectorAll(".planet-system .planet[data-modal]")];
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const planetDefinitions = [
  {
    id: "education",
    label: "Education",
    palette: ["#071b3a", "#276694", "#56a995", "#b8d8d0"],
    pattern: "continents",
    atmosphere: "#70c7ff",
    orbitRadius: 2.65,
    radius: 0.76,
    orbitPeriod: 240,
    spinPeriod: 54,
    inclination: 12,
    ascendingNode: 0,
    phase: 0,
  },
  {
    id: "skills",
    label: "Skills",
    palette: ["#100a29", "#493078", "#9262c9", "#d4b7f4"],
    pattern: "bands",
    atmosphere: "#a77aff",
    orbitRadius: 4.35,
    radius: 0.72,
    orbitPeriod: 300,
    spinPeriod: 42,
    inclination: 24,
    ascendingNode: 261,
    phase: 170,
  },
  {
    id: "qualifications",
    label: "Qualifications",
    palette: ["#21172b", "#68495b", "#ad7757", "#ead2a3"],
    pattern: "rocky",
    atmosphere: "#f1b878",
    orbitRadius: 6.05,
    radius: 0.78,
    orbitPeriod: 390,
    spinPeriod: 48,
    inclination: 37,
    ascendingNode: 140,
    phase: 5,
  },
  {
    id: "activities",
    label: "Activities",
    palette: ["#071c2a", "#205362", "#4d927e", "#b5dcb8"],
    pattern: "bands",
    atmosphere: "#70d8bd",
    orbitRadius: 7.75,
    radius: 0.74,
    orbitPeriod: 500,
    spinPeriod: 52,
    inclination: 50,
    ascendingNode: 39,
    phase: 175,
  },
  {
    id: "interests",
    label: "Interests",
    palette: ["#07172c", "#1a526b", "#4c9fab", "#c2edf0"],
    pattern: "craters",
    atmosphere: "#65cee0",
    orbitRadius: 9.45,
    radius: 0.7,
    orbitPeriod: 630,
    spinPeriod: 60,
    inclination: 63,
    ascendingNode: 283,
    phase: 10,
  },
];

const sunRadius = 1.35;
const planetMeshes = new Map();
const orbitLines = new Map();
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const temporaryCenter = new THREE.Vector3();
const temporaryEdge = new THREE.Vector3();
const cameraRight = new THREE.Vector3();
const orbitalPosition = new THREE.Vector3();

let renderer = null;
let controls = null;
let scene = null;
let camera = null;
let sunMesh = null;
let flareGroup = null;
let startTime = 0;
let lastFrameTime = 0;
let minimumFrameTime = 0;
let reducedMotion = reducedMotionQuery.matches;
let needsRender = true;
let frameScheduled = false;
let settlingUntil = 0;
let visible = true;
let initialCameraPosition = new THREE.Vector3();
let initialDistance = 1;

const profilePhotoUrl = new URL("../assets/profile-photo.png", import.meta.url).href;
const desktopQuery = window.matchMedia("(min-width: 801px)");

function showFallback(message, error) {
  if (error) {
    console.error("The About 3D scene could not be initialized.", error);
  } else {
    console.warn(message);
  }

  system.classList.remove("webgl-active", "is-dragging");
  resetButton.hidden = true;
  sceneStatus.textContent = message;
  sceneStatus.hidden = false;

  if (renderer) {
    renderer.setAnimationLoop(null);
    renderer.dispose();
    renderer = null;
  }
}

function hashNoise(x, y, seed) {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function createProfilePhotoTexture(profileTexture) {
  const size = 512;
  const image = profileTexture.image;
  const sourceSize = Math.min(image.naturalWidth || image.width, image.naturalHeight || image.height);
  const sourceX = ((image.naturalWidth || image.width) - sourceSize) * 0.5;
  const sourceY = ((image.naturalHeight || image.height) - sourceSize) * 0.5;
  const photoCanvas = document.createElement("canvas");
  photoCanvas.width = size;
  photoCanvas.height = size;
  const context = photoCanvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create the profile photo texture.");
  }

  context.save();
  context.beginPath();
  context.arc(size / 2, size / 2, size * 0.475, 0, Math.PI * 2);
  context.clip();
  context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, size, size);
  context.restore();

  context.beginPath();
  context.arc(size / 2, size / 2, size * 0.465, 0, Math.PI * 2);
  context.strokeStyle = "rgba(255, 205, 132, 0.9)";
  context.lineWidth = size * 0.018;
  context.stroke();

  const texture = new THREE.CanvasTexture(photoCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return texture;
}

function createSphericalCapGeometry(radius, angularRadius, radialSegments = 24, angularSegments = 64) {
  const positions = [0, 0, radius];
  const uvs = [0.5, 0.5];
  const indices = [];

  for (let ring = 1; ring <= radialSegments; ring += 1) {
    const polarAngle = angularRadius * ring / radialSegments;
    const ringRadius = Math.sin(polarAngle);
    for (let segment = 0; segment < angularSegments; segment += 1) {
      const azimuth = segment / angularSegments * Math.PI * 2;
      const x = ringRadius * Math.cos(azimuth);
      const y = ringRadius * Math.sin(azimuth);
      positions.push(radius * x, radius * y, radius * Math.cos(polarAngle));

      const uvRadius = ringRadius / Math.sin(angularRadius);
      uvs.push(0.5 + uvRadius * Math.cos(azimuth) * 0.5, 0.5 + uvRadius * Math.sin(azimuth) * 0.5);
    }
  }

  const firstRingStart = 1;
  for (let segment = 0; segment < angularSegments; segment += 1) {
    const nextSegment = (segment + 1) % angularSegments;
    indices.push(0, firstRingStart + segment, firstRingStart + nextSegment);
  }

  for (let ring = 1; ring < radialSegments; ring += 1) {
    const innerRingStart = 1 + (ring - 1) * angularSegments;
    const outerRingStart = innerRingStart + angularSegments;
    for (let segment = 0; segment < angularSegments; segment += 1) {
      const nextSegment = (segment + 1) % angularSegments;
      const inner = innerRingStart + segment;
      const innerNext = innerRingStart + nextSegment;
      const outer = outerRingStart + segment;
      const outerNext = outerRingStart + nextSegment;
      indices.push(inner, outer, innerNext, innerNext, outer, outerNext);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function seededNoise(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const xAmount = THREE.MathUtils.smoothstep(x - x0, 0, 1);
  const yAmount = THREE.MathUtils.smoothstep(y - y0, 0, 1);
  const top = THREE.MathUtils.lerp(hashNoise(x0, y0, seed), hashNoise(x0 + 1, y0, seed), xAmount);
  const bottom = THREE.MathUtils.lerp(hashNoise(x0, y0 + 1, seed), hashNoise(x0 + 1, y0 + 1, seed), xAmount);
  return THREE.MathUtils.lerp(top, bottom, yAmount);
}

function mixColor(from, to, amount) {
  return from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount));
}

function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function samplePalette(palette, amount) {
  const scaled = THREE.MathUtils.clamp(amount, 0, 0.999) * (palette.length - 1);
  const index = Math.floor(scaled);
  return mixColor(palette[index], palette[index + 1], scaled - index);
}

function createSurfaceTextures(definition, resolution, seed) {
  const width = resolution;
  const height = Math.round(resolution / 2);
  const colorCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  colorCanvas.width = width;
  colorCanvas.height = height;
  bumpCanvas.width = width;
  bumpCanvas.height = height;

  const colorContext = colorCanvas.getContext("2d", { willReadFrequently: true });
  const bumpContext = bumpCanvas.getContext("2d", { willReadFrequently: true });
  if (!colorContext || !bumpContext) {
    throw new Error(`Could not create the ${definition.label} texture canvases.`);
  }

  const colorPixels = colorContext.createImageData(width, height);
  const bumpPixels = bumpContext.createImageData(width, height);
  const palette = definition.palette.map(hexToRgb);

  for (let y = 0; y < height; y += 1) {
    const latitude = y / height;
    for (let x = 0; x < width; x += 1) {
      const longitude = x / width;
      const index = (y * width + x) * 4;
      const broadNoise =
        Math.sin((longitude * 5.8 + seed) * Math.PI * 2) *
        Math.cos((latitude * 3.2 - seed * 0.7) * Math.PI * 2);
      const detailNoise = seededNoise(x * 0.035, y * 0.045, seed) - 0.5;
      const fineNoise = seededNoise(x * 0.21, y * 0.19, seed + 9) - 0.5;
      let surfaceValue = 0.5 + broadNoise * 0.22 + detailNoise * 0.38 + fineNoise * 0.16;

      if (definition.pattern === "continents") {
        const land = broadNoise + detailNoise * 1.3 > 0.26;
        surfaceValue = land ? 0.68 + detailNoise * 0.26 : 0.12 + detailNoise * 0.25;
      } else if (definition.pattern === "bands") {
        const band = Math.sin((latitude * 8 + Math.sin(longitude * 9 + seed) * 0.13) * Math.PI * 2);
        surfaceValue = 0.48 + band * 0.27 + detailNoise * 0.12;
      } else if (definition.pattern === "craters") {
        const craterNoise = seededNoise(Math.floor(x / 16), Math.floor(y / 11), seed + 4);
        surfaceValue += craterNoise > 0.82 ? -0.2 : 0.02;
      }

      const color = samplePalette(palette, surfaceValue);
      colorPixels.data[index] = color[0];
      colorPixels.data[index + 1] = color[1];
      colorPixels.data[index + 2] = color[2];
      colorPixels.data[index + 3] = 255;

      const relief = Math.round(118 + broadNoise * 42 + detailNoise * 72 + fineNoise * 28);
      bumpPixels.data[index] = relief;
      bumpPixels.data[index + 1] = relief;
      bumpPixels.data[index + 2] = relief;
      bumpPixels.data[index + 3] = 255;
    }
  }

  colorContext.putImageData(colorPixels, 0, 0);
  bumpContext.putImageData(bumpPixels, 0, 0);

  if (definition.pattern === "craters" || definition.pattern === "rocky") {
    for (let crater = 0; crater < 24; crater += 1) {
      const x = seededNoise(crater, seed, 3) * width;
      const y = height * (0.18 + seededNoise(crater, seed, 6) * 0.64);
      const radius = 2 + seededNoise(crater, seed, 11) * (definition.pattern === "rocky" ? 11 : 8);
      const shade = definition.pattern === "rocky" ? "rgba(35, 23, 35, 0.22)" : "rgba(5, 23, 37, 0.32)";
      colorContext.beginPath();
      colorContext.arc(x, y, radius, 0, Math.PI * 2);
      colorContext.fillStyle = shade;
      colorContext.fill();
      colorContext.beginPath();
      colorContext.arc(x - radius * 0.16, y - radius * 0.2, radius * 0.68, Math.PI, Math.PI * 2);
      colorContext.strokeStyle = "rgba(235, 244, 255, 0.12)";
      colorContext.lineWidth = Math.max(1, radius * 0.12);
      colorContext.stroke();
    }
  }

  const colorTexture = new THREE.CanvasTexture(colorCanvas);
  colorTexture.colorSpace = THREE.SRGBColorSpace;
  colorTexture.wrapS = THREE.RepeatWrapping;
  colorTexture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  colorTexture.needsUpdate = true;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  bumpTexture.needsUpdate = true;

  return { colorTexture, bumpTexture };
}

function createSurfaceLabelTexture(definition, resolution) {
  const canvas = document.createElement("canvas");
  canvas.width = resolution;
  canvas.height = Math.round(resolution / 2);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error(`Could not create the ${definition.label} label texture.`);
  }

  const labelSize = Math.round(resolution * (definition.label.length > 10 ? 0.036 : 0.046));
  context.font = `700 ${labelSize}px Outfit, Arial, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = Math.max(2, labelSize * 0.14);
  context.strokeStyle = "rgba(3, 8, 20, 0.78)";
  context.fillStyle = "rgba(255, 255, 255, 0.96)";
  context.shadowColor = "rgba(12, 24, 49, 0.9)";
  context.shadowBlur = labelSize * 0.22;

  [0.25, 0.75].forEach((position, index) => {
    const x = canvas.width * position;
    context.save();
    if (index === 1) {
      context.translate(x, 0);
      context.scale(-1, 1);
      context.translate(-x, 0);
    }
    context.strokeText(definition.label, x, canvas.height * 0.5, resolution * 0.4);
    context.fillText(definition.label, x, canvas.height * 0.5, resolution * 0.4);
    context.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return texture;
}

function createGlowTexture() {
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const context = glowCanvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create the Sun's corona texture.");
  }

  const gradient = context.createRadialGradient(128, 128, 12, 128, 128, 128);
  gradient.addColorStop(0, "rgba(255, 249, 218, 0.7)");
  gradient.addColorStop(0.22, "rgba(255, 181, 78, 0.34)");
  gradient.addColorStop(0.52, "rgba(255, 126, 48, 0.11)");
  gradient.addColorStop(0.78, "rgba(122, 83, 242, 0.045)");
  gradient.addColorStop(1, "rgba(80, 104, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(glowCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createStarField() {
  const mobile = !desktopQuery.matches;
  const starCount = mobile ? 280 : 620;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  let seed = 1987;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const colorOptions = [
    new THREE.Color("#b8d8ff"),
    new THREE.Color("#d2baff"),
    new THREE.Color("#f7e7c7"),
  ];

  for (let index = 0; index < starCount; index += 1) {
    const direction = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
    const distance = 24 + random() * 24;
    const positionIndex = index * 3;
    positions[positionIndex] = direction.x * distance;
    positions[positionIndex + 1] = direction.y * distance;
    positions[positionIndex + 2] = direction.z * distance;

    const color = colorOptions[Math.floor(random() * colorOptions.length)];
    colors[positionIndex] = color.r;
    colors[positionIndex + 1] = color.g;
    colors[positionIndex + 2] = color.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: mobile ? 0.075 : 0.085,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -2;
  scene.add(stars);
}

function setOrbitalPosition(target, definition, angle, radius = definition.orbitRadius) {
  const inclination = THREE.MathUtils.degToRad(definition.inclination);
  const ascendingNode = THREE.MathUtils.degToRad(definition.ascendingNode);
  const cosNode = Math.cos(ascendingNode);
  const sinNode = Math.sin(ascendingNode);
  const cosInclination = Math.cos(inclination);
  const cosAngle = Math.cos(angle);
  const sinAngle = Math.sin(angle);

  target.set(
    radius * (cosNode * cosAngle - sinNode * cosInclination * sinAngle),
    radius * (sinNode * cosAngle + cosNode * cosInclination * sinAngle),
    radius * Math.sin(inclination) * sinAngle,
  );
  return target;
}

function createOrbitGeometry(definition) {
  const points = [];
  const segments = 144;
  const point = new THREE.Vector3();
  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    setOrbitalPosition(point, definition, angle);
    points.push(point.x, point.y, point.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}

function buildScene(profileTexture) {
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0x9ebfff, 0x090b20, 1.18));
  scene.add(new THREE.AmbientLight(0x32275c, 0.32));

  const sunlight = new THREE.DirectionalLight(0xffe2b4, 1.45);
  sunlight.position.set(-7, 9, 10);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(desktopQuery.matches ? 1024 : 512, desktopQuery.matches ? 1024 : 512);
  sunlight.shadow.camera.left = -10;
  sunlight.shadow.camera.right = 10;
  sunlight.shadow.camera.top = 10;
  sunlight.shadow.camera.bottom = -10;
  sunlight.shadow.camera.near = 0.5;
  sunlight.shadow.camera.far = 36;
  sunlight.shadow.bias = -0.00025;
  sunlight.shadow.normalBias = 0.025;
  scene.add(sunlight);

  const sunLight = new THREE.PointLight(0xffb35d, 62, 18, 1.6);
  scene.add(sunLight);

  const sunGroup = new THREE.Group();
  scene.add(sunGroup);

  const sunGeometry = new THREE.SphereGeometry(sunRadius, 56, 40);
  const sunMaterial = new THREE.MeshStandardMaterial({
    color: 0xffa53d,
    emissive: new THREE.Color(0xffb15a),
    emissiveIntensity: 0.58,
    roughness: 0.82,
    metalness: 0,
  });
  sunMesh = new THREE.Mesh(sunGeometry, sunMaterial);
  sunMesh.castShadow = true;
  sunMesh.receiveShadow = true;
  sunMesh.userData.modalId = "about-me";
  sunGroup.add(sunMesh);

  const photoMaterial = new THREE.MeshBasicMaterial({
    map: createProfilePhotoTexture(profileTexture),
    transparent: true,
    alphaTest: 0.01,
    depthTest: true,
    depthWrite: true,
  });
  const photo = new THREE.Mesh(
    createSphericalCapGeometry(sunRadius + 0.006, Math.asin(0.86)),
    photoMaterial,
  );
  sunGroup.add(photo);

  const coronaGeometry = new THREE.SphereGeometry(sunRadius * 1.09, 40, 28);
  const coronaMaterial = new THREE.MeshBasicMaterial({
    color: 0xffa64c,
    transparent: true,
    opacity: 0.17,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  sunGroup.add(new THREE.Mesh(coronaGeometry, coronaMaterial));

  const glowMaterial = new THREE.SpriteMaterial({
    map: createGlowTexture(),
    color: 0xffc070,
    transparent: true,
    opacity: 0.74,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMaterial);
  glow.scale.set(5.1, 5.1, 1);
  glow.renderOrder = -1;
  sunGroup.add(glow);

  flareGroup = new THREE.Group();
  const flarePositions = [];
  for (let index = 0; index < 32; index += 1) {
    const angle = (index / 32) * Math.PI * 2;
    const innerRadius = sunRadius * 1.02;
    const outerRadius = sunRadius * (index % 2 === 0 ? 1.32 : 1.18);
    flarePositions.push(
      Math.cos(angle) * innerRadius,
      Math.sin(angle) * innerRadius,
      0,
      Math.cos(angle) * outerRadius,
      Math.sin(angle) * outerRadius,
      0,
    );
  }
  const flareGeometry = new THREE.BufferGeometry();
  flareGeometry.setAttribute("position", new THREE.Float32BufferAttribute(flarePositions, 3));
  const flareMaterial = new THREE.LineBasicMaterial({
    color: 0xffbc68,
    transparent: true,
    opacity: 0.33,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  flareGroup.add(new THREE.LineSegments(flareGeometry, flareMaterial));
  sunGroup.add(flareGroup);

  createStarField();

  const sphereGeometry = new THREE.SphereGeometry(1, desktopQuery.matches ? 48 : 36, desktopQuery.matches ? 32 : 24);
  const atmosphereGeometry = new THREE.SphereGeometry(1, desktopQuery.matches ? 40 : 28, desktopQuery.matches ? 28 : 20);
  const resolution = desktopQuery.matches ? 512 : 256;

  planetDefinitions.forEach((definition, index) => {
    const textures = createSurfaceTextures(definition, resolution, index + 1);
    const material = new THREE.MeshStandardMaterial({
      map: textures.colorTexture,
      bumpMap: textures.bumpTexture,
      bumpScale: 0.065,
      roughness: definition.pattern === "bands" ? 0.62 : 0.78,
      metalness: 0.035,
    });
    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.scale.setScalar(definition.radius);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.modalId = definition.id;
    mesh.userData.definition = definition;
    scene.add(mesh);
    planetMeshes.set(definition.id, mesh);

    const atmosphere = new THREE.Mesh(
      atmosphereGeometry,
      new THREE.MeshBasicMaterial({
        color: definition.atmosphere,
        transparent: true,
        opacity: 0.105,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    atmosphere.scale.setScalar(1.095);
    mesh.add(atmosphere);
    mesh.userData.atmosphere = atmosphere;

    const labelMaterial = new THREE.MeshBasicMaterial({
      map: createSurfaceLabelTexture(definition, resolution),
      transparent: true,
      alphaTest: 0.01,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const labelMesh = new THREE.Mesh(sphereGeometry, labelMaterial);
    labelMesh.scale.setScalar(1.005);
    mesh.add(labelMesh);
    mesh.userData.labelMesh = labelMesh;

    const orbitMaterial = new THREE.LineBasicMaterial({
      color: definition.atmosphere,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const orbit = new THREE.LineLoop(createOrbitGeometry(definition), orbitMaterial);
    orbit.renderOrder = -1;
    scene.add(orbit);
    orbitLines.set(definition.id, orbit);
  });

}

function setPlanetPositions(elapsedSeconds) {
  const elapsed = reducedMotion ? 0 : elapsedSeconds;

  planetDefinitions.forEach((definition) => {
    const mesh = planetMeshes.get(definition.id);
    const angle = THREE.MathUtils.degToRad(definition.phase) + elapsed * (Math.PI * 2 / definition.orbitPeriod);
    mesh.position.copy(setOrbitalPosition(orbitalPosition, definition, angle));

    const rotation = reducedMotion ? 0 : elapsed * (Math.PI * 2 / definition.spinPeriod);
    mesh.rotation.set(
      THREE.MathUtils.degToRad(8 + definition.inclination * 0.05),
      rotation,
      THREE.MathUtils.degToRad(2),
    );
    mesh.userData.atmosphere.scale.setScalar(1.095);
    mesh.userData.labelMesh.quaternion.copy(mesh.quaternion).invert();
    mesh.userData.labelMesh.scale.setScalar(1.005);

    mesh.scale.setScalar(definition.radius);
  });
}

function projectWorldPoint(object, radius, width, height) {
  object.getWorldPosition(temporaryCenter);
  const centerNdc = temporaryCenter.clone().project(camera);
  cameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
  temporaryEdge.copy(temporaryCenter).addScaledVector(cameraRight, radius).project(camera);
  const diameter = Math.max(44, Math.abs(temporaryEdge.x - centerNdc.x) * width);
  return {
    x: (centerNdc.x * 0.5 + 0.5) * width,
    y: (-centerNdc.y * 0.5 + 0.5) * height,
    diameter,
    visible: centerNdc.z > -1 && centerNdc.z < 1,
  };
}

function positionSelectionTarget(element, point) {
  element.style.left = `${point.x}px`;
  element.style.top = `${point.y}px`;
  element.style.width = `${point.diameter}px`;
  element.style.height = `${point.diameter}px`;
  element.style.visibility = point.visible ? "visible" : "hidden";
}

function updateScreenTargets() {
  const bounds = system.getBoundingClientRect();
  const width = bounds.width;
  const height = bounds.height;
  camera.updateMatrixWorld();
  scene.updateMatrixWorld(true);

  planetDefinitions.forEach((definition) => {
    const mesh = planetMeshes.get(definition.id);
    const selection = system.querySelector(`[data-modal="${definition.id}"]`);
    const point = projectWorldPoint(mesh, definition.radius, width, height);
    positionSelectionTarget(selection, point);
  });

  const sunPoint = projectWorldPoint(sunMesh, sunRadius, width, height);
  positionSelectionTarget(profileTrigger, sunPoint);
  profileName.style.left = `${sunPoint.x}px`;
  profileName.style.top = `${sunPoint.y + sunPoint.diameter * 0.5 + (desktopQuery.matches ? 1 : -20)}px`;
  const nameWidth = Math.min(desktopQuery.matches ? 250 : 150, width - 32);
  profileName.style.width = `${nameWidth}px`;
  profileName.style.height = `${nameWidth * 100 / 360}px`;
}

function updateOrbitGeometries() {
  planetDefinitions.forEach((definition) => {
    const orbit = orbitLines.get(definition.id);
    const oldGeometry = orbit.geometry;
    orbit.geometry = createOrbitGeometry(definition);
    oldGeometry.dispose();
  });
}

function getOrbitalViewExtents() {
  let halfWidth = sunRadius * 1.32;
  let halfHeight = sunRadius * 1.32;

  planetDefinitions.forEach((definition) => {
    const inclination = THREE.MathUtils.degToRad(definition.inclination);
    const ascendingNode = THREE.MathUtils.degToRad(definition.ascendingNode);
    const cosNode = Math.cos(ascendingNode);
    const sinNode = Math.sin(ascendingNode);
    const cosInclination = Math.cos(inclination);
    const radius = definition.orbitRadius;
    const visibleRadius = definition.radius * 1.1;
    const xExtent = radius * Math.sqrt(cosNode * cosNode + sinNode * sinNode * cosInclination * cosInclination);
    const yExtent = radius * Math.sqrt(sinNode * sinNode + cosNode * cosNode * cosInclination * cosInclination);
    halfWidth = Math.max(halfWidth, xExtent + visibleRadius);
    halfHeight = Math.max(halfHeight, yExtent + visibleRadius);
  });

  return { halfWidth, halfHeight };
}

function resizeScene() {
  if (!renderer || !camera || !system.classList.contains("webgl-active")) {
    return;
  }

  const bounds = system.getBoundingClientRect();
  if (bounds.width < 1 || bounds.height < 1) {
    return;
  }

  const fieldOfView = THREE.MathUtils.degToRad(camera.fov);
  const aspect = bounds.width / bounds.height;
  const extents = getOrbitalViewExtents();
  const requiredHalfFrame = Math.max(extents.halfHeight, extents.halfWidth / aspect);
  initialDistance = requiredHalfFrame / Math.tan(fieldOfView / 2) * 1.08;
  const initialTarget = new THREE.Vector3(0, 0, 0);
  initialCameraPosition.set(0, 0, initialDistance);

  const currentTarget = controls.target.clone();
  const currentOffset = camera.position.clone().sub(currentTarget);
  const zoomRatio = currentOffset.length() / (initialDistance || 1);
  const keepCurrentView = needsRender === false;

  const mobile = !desktopQuery.matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.7));
  renderer.setSize(bounds.width, bounds.height, false);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  updateOrbitGeometries();

  if (keepCurrentView && currentOffset.length() > 0) {
    const direction = currentOffset.normalize();
    controls.target.copy(currentTarget);
    camera.position.copy(currentTarget).addScaledVector(direction, initialDistance * zoomRatio);
  } else {
    controls.target.copy(initialTarget);
    camera.position.copy(initialCameraPosition);
  }

  controls.minDistance = initialDistance * 0.58;
  controls.maxDistance = initialDistance * 2.1;
  controls.update();
  controls.saveState();
  needsRender = true;
  updateScreenTargets();
  scheduleFrame();
}

function selectMeshAtEvent(event) {
  const bounds = canvas.getBoundingClientRect();
  pointerNdc.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointerNdc.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  const targets = [sunMesh, ...planetMeshes.values()];
  const intersection = raycaster.intersectObjects(targets, false)[0];
  if (!intersection) {
    return;
  }

  const selection = system.querySelector(`[data-modal="${intersection.object.userData.modalId}"]`);
  selection?.click();
}

function resetView() {
  controls.target.set(0, 0, 0);
  camera.position.copy(initialCameraPosition);
  controls.update();
  needsRender = true;
  settlingUntil = performance.now() + 450;
  scheduleFrame();
}

function scheduleFrame() {
  if (frameScheduled || !renderer) {
    return;
  }
  frameScheduled = true;
  requestAnimationFrame(renderFrame);
}

function renderFrame(time) {
  frameScheduled = false;
  if (!renderer) {
    return;
  }

  if (document.hidden || !visible) {
    return;
  }

  if (reducedMotion && !needsRender && time > settlingUntil) {
    return;
  }
  if (!reducedMotion && time - lastFrameTime < minimumFrameTime) {
    scheduleFrame();
    return;
  }

  const elapsed = startTime ? (time - startTime) / 1000 : 0;
  setPlanetPositions(elapsed);
  if (!reducedMotion) {
    flareGroup.rotation.z = Math.sin(time * 0.00012) * 0.035;
  }

  controls.update();
  updateScreenTargets();
  renderer.render(scene, camera);
  lastFrameTime = time;
  needsRender = false;

  if (!reducedMotion || time < settlingUntil) {
    scheduleFrame();
  }
}

function initializeScene(profileTexture) {
  const mobile = !desktopQuery.matches;
  profileTexture.colorSpace = THREE.SRGBColorSpace;
  profileTexture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

  buildScene(profileTexture);
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 90);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.rotateSpeed = 0.56;
  controls.zoomSpeed = 0.72;
  controls.panSpeed = 0.7;
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.PAN,
  };
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN,
  };
  controls.target.set(0, 0, 0);

  const pixelRatioLimit = mobile ? 1.25 : 1.7;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioLimit));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  minimumFrameTime = mobile ? 1000 / 30 : 1000 / 60;

  system.classList.add("webgl-active");
  resetButton.hidden = false;
  sceneStatus.hidden = true;
  resizeScene();
  updateScreenTargets();

  controls.addEventListener("change", () => {
    needsRender = true;
    settlingUntil = performance.now() + 450;
    scheduleFrame();
  });
  controls.addEventListener("start", () => {
    system.classList.add("is-dragging");
    settlingUntil = Number.POSITIVE_INFINITY;
    scheduleFrame();
  });
  controls.addEventListener("end", () => {
    system.classList.remove("is-dragging");
    settlingUntil = performance.now() + 650;
    scheduleFrame();
  });

  canvas.addEventListener("click", selectMeshAtEvent);
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    showFallback("3D graphics stopped. The static planet view is available instead.");
  });
  resetButton.addEventListener("click", resetView);

  const resizeObserver = new ResizeObserver(resizeScene);
  resizeObserver.observe(system);
  window.addEventListener("resize", resizeScene, { passive: true });
  document.addEventListener("visibilitychange", () => {
    needsRender = true;
    scheduleFrame();
  });

  if ("IntersectionObserver" in window) {
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      needsRender = true;
      scheduleFrame();
    });
    visibilityObserver.observe(system);
  }

  reducedMotionQuery.addEventListener("change", (event) => {
    reducedMotion = event.matches;
    startTime = performance.now();
    needsRender = true;
    scheduleFrame();
  });

  startTime = performance.now();
  needsRender = true;
  scheduleFrame();

}

function startScene() {
  if (!system || !canvas || !resetButton || !sceneStatus || !profileTrigger || !profileName || planetButtons.length !== 5) {
    console.error("The About 3D scene is missing required markup or one of its five planet controls.");
    return;
  }

  const contextAttributes = {
    alpha: true,
    antialias: desktopQuery.matches,
    powerPreference: "high-performance",
  };
  let context;
  try {
    context = canvas.getContext("webgl2", contextAttributes);
  } catch (error) {
    showFallback("WebGL could not start. The static planet view is available instead.", error);
    return;
  }

  if (!context) {
    showFallback("WebGL is not available in this browser. The static planet view is available instead.");
    return;
  }

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      context,
      alpha: true,
      antialias: desktopQuery.matches,
      powerPreference: "high-performance",
    });
  } catch (error) {
    showFallback("WebGL could not start. The static planet view is available instead.", error);
    return;
  }

  const loader = new THREE.TextureLoader();
  loader.load(
    profilePhotoUrl,
    (profileTexture) => {
      try {
        initializeScene(profileTexture);
      } catch (error) {
        showFallback("The 3D scene could not be initialized. The static planet view is available instead.", error);
      }
    },
    undefined,
    (error) => showFallback("The profile photo could not be loaded for the 3D Sun. The static planet view is available instead.", error),
  );
}

startScene();
