import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ArtifactKind } from "../../domain/memoryEntry";
import type { GestureTelemetry } from "../seal/gesture/gestureEngine";
import {
  GALAXY_STAGE_HEIGHT,
  GALAXY_STAGE_WIDTH,
  type StageArtifactNode
} from "./layout";
import {
  createArtifactRestState,
  updateArtifactRepulsion,
  type ArtifactMotionState,
  type ArtifactPoint
} from "./threeGalaxyPhysics";

type ThreeGalaxyStageProps = {
  artifacts?: StageArtifactNode[];
  activeArtifactId?: string | null;
  lockedArtifactId?: string | null;
  gestureTelemetry?: GestureTelemetry | null;
};

const FINGERTIP_INDICES = [4, 8, 12, 16, 20] as const;
const TRAIL_LENGTH = 6;
const REPULSION_RADIUS = 72;
const REPULSION_STRENGTH = 18;
const REPULSION_RETURN_LERP = 0.14;
const REST_MOTION = { offsetX: 0, offsetY: 0, glowBoost: 0 };

type TipObjects = {
  core: THREE.Sprite;
  halo: THREE.Sprite;
  trail: THREE.Sprite[];
};

type ArtifactObjects = {
  id: string;
  kind: ArtifactKind;
  root: THREE.Group;
  halo: THREE.Sprite;
  core: THREE.Sprite;
  tail: THREE.Sprite[];
  phase: number;
  baseX: number;
  baseY: number;
};

type ArtifactTextures = {
  diaryCore: THREE.CanvasTexture;
  cometCore: THREE.CanvasTexture;
  halo: THREE.CanvasTexture;
  tail: THREE.CanvasTexture;
  dust: THREE.CanvasTexture;
};

function createParticleTexture(
  innerColor: string,
  outerColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  if (!context) {
    return new THREE.CanvasTexture(canvas);
  }

  const gradient = context.createRadialGradient(48, 48, 3, 48, 48, 48);
  gradient.addColorStop(0, innerColor);
  gradient.addColorStop(0.24, outerColor);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 96, 96);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createStarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) {
    return new THREE.CanvasTexture(canvas);
  }

  context.translate(64, 64);
  context.fillStyle = "rgba(255, 250, 220, 0.98)";
  context.shadowColor = "rgba(252, 211, 77, 0.42)";
  context.shadowBlur = 16;
  context.beginPath();
  for (let index = 0; index < 10; index += 1) {
    const angle = (-Math.PI / 2) + (index * Math.PI) / 5;
    const radius = index % 2 === 0 ? 36 : 16;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  }
  context.closePath();
  context.fill();

  context.beginPath();
  context.arc(0, 0, 11, 0, Math.PI * 2);
  context.fillStyle = "rgba(255,255,255,0.94)";
  context.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCometTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) {
    return new THREE.CanvasTexture(canvas);
  }

  const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 46);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.28, "rgba(226, 232, 240, 0.96)");
  gradient.addColorStop(0.62, "rgba(125, 211, 252, 0.5)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);

  context.strokeStyle = "rgba(255,255,255,0.8)";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(40, 70);
  context.lineTo(88, 58);
  context.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createTailTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) {
    return new THREE.CanvasTexture(canvas);
  }

  const gradient = context.createLinearGradient(180, 32, 8, 32);
  gradient.addColorStop(0, "rgba(255,255,255,0.95)");
  gradient.addColorStop(0.2, "rgba(125, 211, 252, 0.68)");
  gradient.addColorStop(0.72, "rgba(56, 189, 248, 0.14)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.beginPath();
  context.ellipse(96, 32, 84, 16, -0.22, 0, Math.PI * 2);
  context.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createArtifactTextures(): ArtifactTextures {
  return {
    diaryCore: createStarTexture(),
    cometCore: createCometTexture(),
    halo: createParticleTexture(
      "rgba(255,255,255,0.96)",
      "rgba(255,255,255,0.38)"
    ),
    tail: createTailTexture(),
    dust: createParticleTexture(
      "rgba(255,255,255,0.82)",
      "rgba(125, 211, 252, 0.2)"
    )
  };
}

function canUseWebGL(): boolean {
  if (
    typeof document === "undefined" ||
    typeof window === "undefined"
  ) {
    return false;
  }
  if (
    typeof (
      window as Window & { WebGLRenderingContext?: unknown }
    ).WebGLRenderingContext === "undefined"
  ) {
    return false;
  }
  const canvas = document.createElement("canvas");
  return !!(
    canvas.getContext("webgl") || canvas.getContext("experimental-webgl")
  );
}

function toScenePosition(x: number, y: number) {
  return {
    x: x - GALAXY_STAGE_WIDTH / 2,
    y: GALAXY_STAGE_HEIGHT / 2 - y
  };
}

function createArtifactVisual(
  artifact: StageArtifactNode,
  textures: ArtifactTextures
): ArtifactObjects {
  const tint = new THREE.Color(artifact.color);
  const root = new THREE.Group();
  root.position.z = -1;

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.halo,
      color: tint.clone().lerp(new THREE.Color("#ffffff"), 0.36),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: artifact.kind === "future-comet" ? 0.42 : 0.34
    })
  );
  halo.scale.setScalar(42);
  root.add(halo);

  const core = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map:
        artifact.kind === "future-comet"
          ? textures.cometCore
          : textures.diaryCore,
      color: tint,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.96
    })
  );
  core.scale.setScalar(artifact.kind === "future-comet" ? 20 : 22);
  root.add(core);

  const tail =
    artifact.kind === "future-comet"
      ? Array.from({ length: 3 }, (_, index) => {
          const sprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: textures.tail,
              color: tint.clone().lerp(
                new THREE.Color("#ffffff"),
                0.18 + index * 0.06
              ),
              transparent: true,
              depthTest: false,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              opacity: 0.34 - index * 0.08
            })
          );
          sprite.center.set(0.78, 0.5);
          sprite.position.set(-18 - index * 18, 6 + index * 4, 0);
          sprite.scale.set(48 - index * 10, 12 - index * 2, 1);
          root.add(sprite);
          return sprite;
        })
      : [];

  return {
    id: artifact.id,
    kind: artifact.kind,
    root,
    halo,
    core,
    tail,
    phase: Math.random() * Math.PI * 2,
    baseX: artifact.x,
    baseY: artifact.y
  };
}

function disposeArtifactVisual(
  scene: THREE.Scene,
  artifact: ArtifactObjects
) {
  scene.remove(artifact.root);
  artifact.root.traverse((object) => {
    if (object instanceof THREE.Sprite) {
      object.material.dispose();
    }
  });
}

function createBackgroundDust(texture: THREE.Texture) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(new Float32Array(180 * 3), 3)
  );

  const material = new THREE.PointsMaterial({
    map: texture,
    size: 7,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    opacity: 0.28,
    blending: THREE.AdditiveBlending
  });

  return {
    geometry,
    material,
    points: new THREE.Points(geometry, material)
  };
}

function buildSpineCurve(
  artifacts: StageArtifactNode[]
): THREE.CatmullRomCurve3 | null {
  if (artifacts.length < 2) {
    return null;
  }

  return new THREE.CatmullRomCurve3(
    artifacts.map((artifact) => {
      const point = toScenePosition(artifact.x, artifact.y);
      return new THREE.Vector3(point.x, point.y, -8);
    })
  );
}

function syncBackgroundDust(
  geometry: THREE.BufferGeometry,
  artifacts: StageArtifactNode[]
) {
  const positions = geometry.getAttribute("position");
  if (!(positions instanceof THREE.BufferAttribute)) {
    return;
  }

  const curve = buildSpineCurve(artifacts);
  if (!curve) {
    for (let index = 0; index < positions.count; index += 1) {
      positions.setXYZ(index, 0, 0, -8);
    }
    positions.needsUpdate = true;
    return;
  }

  for (let index = 0; index < positions.count; index += 1) {
    const t = positions.count === 1 ? 0.5 : index / (positions.count - 1);
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const normalOffset = ((index % 5) - 2) * 6;
    const depthOffset = (index % 3) * -0.35;
    positions.setXYZ(
      index,
      point.x - tangent.y * normalOffset,
      point.y + tangent.x * normalOffset,
      point.z + depthOffset
    );
  }

  positions.needsUpdate = true;
}

function syncPathLine(
  geometry: THREE.BufferGeometry,
  artifacts: StageArtifactNode[]
) {
  const neighborPoints = artifacts.flatMap((artifact, index) => {
    if (index === artifacts.length - 1) {
      return [];
    }

    const start = toScenePosition(artifact.x, artifact.y);
    const end = toScenePosition(artifacts[index + 1].x, artifacts[index + 1].y);

    return [
      new THREE.Vector3(start.x, start.y, -6),
      new THREE.Vector3(end.x, end.y, -6)
    ];
  });

  geometry.setFromPoints(neighborPoints);
}

function toArtifactPoints(artifacts: StageArtifactNode[]): ArtifactPoint[] {
  return artifacts.map((artifact) => ({
    id: artifact.id,
    x: artifact.x,
    y: artifact.y,
    kind: artifact.kind
  }));
}

function reconcileMotionState(
  current: ArtifactMotionState,
  artifacts: StageArtifactNode[]
): ArtifactMotionState {
  if (artifacts.length === 0) {
    return {};
  }

  const restState = createArtifactRestState(toArtifactPoints(artifacts));
  return Object.fromEntries(
    Object.keys(restState).map((id) => [id, current[id] ?? restState[id]])
  );
}

export function ThreeGalaxyStage({
  artifacts = [],
  activeArtifactId = null,
  lockedArtifactId = null,
  gestureTelemetry = null
}: ThreeGalaxyStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const artifactsRef = useRef<StageArtifactNode[]>(artifacts);
  const activeArtifactIdRef = useRef<string | null>(activeArtifactId);
  const lockedArtifactIdRef = useRef<string | null>(lockedArtifactId);
  const historyRef = useRef<Array<Array<{ x: number; y: number }>>>(
    FINGERTIP_INDICES.map(() => [])
  );
  const pointingFingertipRef = useRef<{ x: number; y: number } | null>(null);
  const pinchCenterRef = useRef<{ x: number; y: number } | null>(null);
  const motionStateRef = useRef<ArtifactMotionState>({});

  useEffect(() => {
    artifactsRef.current = artifacts;
    motionStateRef.current = reconcileMotionState(
      motionStateRef.current,
      artifacts
    );
  }, [artifacts]);

  useEffect(() => {
    activeArtifactIdRef.current = activeArtifactId;
  }, [activeArtifactId]);

  useEffect(() => {
    lockedArtifactIdRef.current = lockedArtifactId;
  }, [lockedArtifactId]);

  useEffect(() => {
    const telemetry = gestureTelemetry;
    if (
      !telemetry?.landmarks ||
      telemetry.state === "fallback" ||
      telemetry.state === "no-hand"
    ) {
      historyRef.current = FINGERTIP_INDICES.map(() => []);
      pointingFingertipRef.current = null;
      pinchCenterRef.current = null;
      return;
    }

    historyRef.current = FINGERTIP_INDICES.map((index, tipIndex) => {
      const point = telemetry.landmarks?.[index];
      if (!point) return [];
      const next = [
        { x: 1 - point.x, y: point.y },
        ...historyRef.current[tipIndex]
      ];
      return next.slice(0, TRAIL_LENGTH + 1);
    });

    if (telemetry.pose === "pointing" && telemetry.landmarks[8]) {
      pointingFingertipRef.current = {
        x: (1 - telemetry.landmarks[8].x) * GALAXY_STAGE_WIDTH,
        y: telemetry.landmarks[8].y * GALAXY_STAGE_HEIGHT
      };
    } else {
      pointingFingertipRef.current = null;
    }

    if (telemetry.pose === "pinch" && telemetry.landmarks[4] && telemetry.landmarks[8]) {
      pinchCenterRef.current = {
        x: (1 - (telemetry.landmarks[4].x + telemetry.landmarks[8].x) / 2) * GALAXY_STAGE_WIDTH,
        y: ((telemetry.landmarks[4].y + telemetry.landmarks[8].y) / 2) * GALAXY_STAGE_HEIGHT
      };
      return;
    }

    pinchCenterRef.current = null;
  }, [gestureTelemetry]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !canUseWebGL()) return;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = "galaxy-view__three-canvas";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(
      -GALAXY_STAGE_WIDTH / 2,
      GALAXY_STAGE_WIDTH / 2,
      GALAXY_STAGE_HEIGHT / 2,
      -GALAXY_STAGE_HEIGHT / 2,
      0.1,
      20
    );
    camera.position.z = 10;

    const coolTexture = createParticleTexture(
      "rgba(255,255,255,0.95)",
      "rgba(125,211,252,0.45)"
    );
    const warmTexture = createParticleTexture(
      "rgba(255,252,235,1)",
      "rgba(251,191,36,0.52)"
    );
    const artifactTextures = createArtifactTextures();
    const backgroundDust = createBackgroundDust(artifactTextures.dust);
    backgroundDust.points.position.z = -4;
    scene.add(backgroundDust.points);
    const pathLineMaterial = new THREE.LineBasicMaterial({
      color: "#7dd3fc",
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthTest: false
    });
    const pathLine = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      pathLineMaterial
    );
    scene.add(pathLine);
    const artifactVisuals = new Map<string, ArtifactObjects>();

    const tipObjects: TipObjects[] = FINGERTIP_INDICES.map((_, tipIndex) => {
      const isWarm = tipIndex === 0 || tipIndex === 1;
      const core = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: isWarm ? warmTexture : coolTexture,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 1
        })
      );
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: isWarm ? warmTexture : coolTexture,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: isWarm ? 0.42 : 0.32
        })
      );
      const trail = Array.from({ length: TRAIL_LENGTH }, () =>
        new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: isWarm ? warmTexture : coolTexture,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            opacity: 0
          })
        )
      );

      scene.add(halo);
      scene.add(core);
      trail.forEach((sprite) => scene.add(sprite));

      return { core, halo, trail };
    });

    const resize = () => {
      const width = host.clientWidth || 1;
      const height = host.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.updateProjectionMatrix();
    };

    resize();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => resize())
        : null;
    observer?.observe(host);
    window.addEventListener("resize", resize);

    const syncArtifacts = () => {
      const artifactMap = new Map(
        artifactsRef.current.map((artifact) => [artifact.id, artifact])
      );

      artifactVisuals.forEach((visual, id) => {
        const nextArtifact = artifactMap.get(id);
        if (!nextArtifact || nextArtifact.kind !== visual.kind) {
          disposeArtifactVisual(scene, visual);
          artifactVisuals.delete(id);
        }
      });

      artifactsRef.current.forEach((artifact) => {
        const existing = artifactVisuals.get(artifact.id);
        if (!existing) {
          const visual = createArtifactVisual(artifact, artifactTextures);
          artifactVisuals.set(artifact.id, visual);
          scene.add(visual.root);
          return;
        }

        existing.baseX = artifact.x;
        existing.baseY = artifact.y;
      });

      syncBackgroundDust(backgroundDust.geometry, artifactsRef.current);
      syncPathLine(pathLine.geometry, artifactsRef.current);
    };

    let frameId = 0;
    const animate = () => {
      const artifactPoints = toArtifactPoints(artifactsRef.current);
      syncArtifacts();
      const emphasized = Boolean(
        lockedArtifactIdRef.current || activeArtifactIdRef.current
      );
      backgroundDust.material.opacity = emphasized ? 0.34 : 0.22;
      pathLineMaterial.opacity = emphasized ? 0.3 : 0.18;
      motionStateRef.current = reconcileMotionState(
        motionStateRef.current,
        artifactsRef.current
      );
      motionStateRef.current = updateArtifactRepulsion(
        motionStateRef.current,
        {
          fingertip: pointingFingertipRef.current,
          radius: REPULSION_RADIUS,
          strength: REPULSION_STRENGTH,
          returnLerp: REPULSION_RETURN_LERP
        },
        artifactPoints
      );

      const time = performance.now();
      artifactVisuals.forEach((artifact) => {
        const motion = motionStateRef.current[artifact.id] ?? REST_MOTION;
        const basePosition = toScenePosition(
          artifact.baseX + motion.offsetX,
          artifact.baseY + motion.offsetY
        );
        const pinchCenter = pinchCenterRef.current;
        const isLocked = lockedArtifactIdRef.current === artifact.id;
        const isActive = activeArtifactIdRef.current === artifact.id;
        const pulse = 1 + Math.sin(time * 0.0014 + artifact.phase) * 0.08;
        const glowScale =
          1 +
          motion.glowBoost * 0.22 +
          (isLocked ? 0.34 : isActive ? 0.18 : 0);
        const lockedPullX =
          isLocked && pinchCenter ? (pinchCenter.x - basePosition.x) * 0.04 : 0;
        const lockedPullY =
          isLocked && pinchCenter ? (pinchCenter.y - basePosition.y) * 0.04 : 0;

        artifact.root.position.set(
          basePosition.x + lockedPullX,
          basePosition.y + lockedPullY,
          -1
        );
        artifact.root.rotation.z =
          artifact.kind === "future-comet"
            ? -0.22 + Math.sin(time * 0.0011 + artifact.phase) * 0.03
            : Math.sin(time * 0.0009 + artifact.phase) * 0.05;

        artifact.core.scale.setScalar(
          (artifact.kind === "future-comet" ? 20 : 22) *
            pulse *
            (isLocked ? 1.28 : isActive ? 1.14 : 1)
        );
        artifact.halo.scale.setScalar(
          (artifact.kind === "future-comet" ? 44 : 48) *
            pulse *
            glowScale *
            (isLocked ? 1.08 : 1)
        );
        artifact.halo.material.opacity =
          (artifact.kind === "future-comet" ? 0.42 : 0.34) +
          motion.glowBoost * 0.18 +
          (isLocked ? 0.2 : isActive ? 0.12 : 0);

        artifact.tail.forEach((sprite, index) => {
          sprite.position.set(
            -18 - index * 18 - motion.glowBoost * 10 - (isLocked ? 8 : 0),
            6 +
              index * 4 +
              Math.sin(time * 0.0017 + artifact.phase + index) * 1.6,
            0
          );
          sprite.material.opacity =
            0.34 - index * 0.08 + (isLocked ? 0.12 : isActive ? 0.06 : 0);
        });
      });

      tipObjects.forEach((objects, tipIndex) => {
        const history = historyRef.current[tipIndex] ?? [];
        const head = history[0];
        const isWarm = tipIndex === 0 || tipIndex === 1;
        if (!head) {
          objects.core.visible = false;
          objects.halo.visible = false;
          objects.trail.forEach((sprite) => {
            sprite.visible = false;
          });
          return;
        }

        const headPosition = toScenePosition(
          head.x * GALAXY_STAGE_WIDTH,
          head.y * GALAXY_STAGE_HEIGHT
        );
        const pulse = 1 + Math.sin(time * 0.002 + tipIndex) * 0.08;

        objects.core.visible = true;
        objects.halo.visible = true;
        objects.core.position.set(headPosition.x, headPosition.y, 2);
        objects.halo.position.set(headPosition.x, headPosition.y, 2);
        objects.core.scale.setScalar((isWarm ? 22 : 18) * pulse);
        objects.halo.scale.setScalar((isWarm ? 44 : 34) * pulse);

        objects.trail.forEach((sprite, trailIndex) => {
          const point = history[trailIndex + 1];
          if (!point) {
            sprite.visible = false;
            return;
          }
          const alpha = 0.28 * (1 - trailIndex / TRAIL_LENGTH);
          sprite.visible = true;
          sprite.material.opacity = alpha;
          const trailPosition = toScenePosition(
            point.x * GALAXY_STAGE_WIDTH,
            point.y * GALAXY_STAGE_HEIGHT
          );
          sprite.position.set(trailPosition.x, trailPosition.y, 2);
          const size =
            (isWarm ? 18 : 14) *
            (1 - trailIndex / (TRAIL_LENGTH + 1));
          sprite.scale.setScalar(size);
        });
      });

      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(animate);
    };

    frameId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(frameId);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      tipObjects.forEach(({ core, halo, trail }) => {
        scene.remove(core);
        scene.remove(halo);
        trail.forEach((sprite) => scene.remove(sprite));
        core.material.dispose();
        halo.material.dispose();
        trail.forEach((sprite) => sprite.material.dispose());
      });
      artifactVisuals.forEach((artifact) =>
        disposeArtifactVisual(scene, artifact)
      );
      pathLine.geometry.dispose();
      pathLineMaterial.dispose();
      backgroundDust.geometry.dispose();
      backgroundDust.material.dispose();
      coolTexture.dispose();
      warmTexture.dispose();
      artifactTextures.diaryCore.dispose();
      artifactTextures.cometCore.dispose();
      artifactTextures.halo.dispose();
      artifactTextures.tail.dispose();
      artifactTextures.dust.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="galaxy-view__three-layer"
      data-testid="galaxy-three-layer"
    />
  );
}
