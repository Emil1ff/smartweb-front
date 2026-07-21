import { useEffect, useRef } from "react";
import { SRGBColorSpace } from "three/src/constants.js";
import { PerspectiveCamera } from "three/src/cameras/PerspectiveCamera.js";
import { BufferAttribute } from "three/src/core/BufferAttribute.js";
import { BufferGeometry } from "three/src/core/BufferGeometry.js";
import { Clock } from "three/src/core/Clock.js";
import { BoxGeometry } from "three/src/geometries/BoxGeometry.js";
import { IcosahedronGeometry } from "three/src/geometries/IcosahedronGeometry.js";
import { OctahedronGeometry } from "three/src/geometries/OctahedronGeometry.js";
import { LineBasicMaterial } from "three/src/materials/LineBasicMaterial.js";
import { MeshBasicMaterial } from "three/src/materials/MeshBasicMaterial.js";
import { PointsMaterial } from "three/src/materials/PointsMaterial.js";
import { Group } from "three/src/objects/Group.js";
import { Line } from "three/src/objects/Line.js";
import { Mesh } from "three/src/objects/Mesh.js";
import { Points } from "three/src/objects/Points.js";
import { WebGLRenderer } from "three/src/renderers/WebGLRenderer.js";
import { Scene } from "three/src/scenes/Scene.js";

const nodePositions = [
  [-2.7, 1.5, 0.2],
  [-1.15, 2.15, -0.4],
  [1.25, 1.75, 0.35],
  [2.65, 0.55, -0.25],
  [1.9, -1.3, 0.4],
  [0.05, -2.05, -0.25],
  [-2.25, -1.25, 0.35],
  [-0.35, 0.25, 0.8],
];

export function AuthScene() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 9.5);

    let renderer;
    try {
      renderer = new WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.outputColorSpace = SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const world = new Group();
    world.rotation.x = -0.08;
    scene.add(world);

    const coreGeometry = new IcosahedronGeometry(1.05, 1);
    const core = new Mesh(
      coreGeometry,
      new MeshBasicMaterial({
        color: 0x60a5fa,
        wireframe: true,
        transparent: true,
        opacity: 0.62,
      }),
    );
    const coreHalo = new Mesh(
      new IcosahedronGeometry(1.28, 1),
      new MeshBasicMaterial({
        color: 0x22d3ee,
        wireframe: true,
        transparent: true,
        opacity: 0.12,
      }),
    );
    world.add(core, coreHalo);

    const nodeGeometry = new OctahedronGeometry(0.2, 0);
    const nodes = nodePositions.map((position, index) => {
      const material = new MeshBasicMaterial({
        color: index === 7 ? 0x67e8f9 : 0xffffff,
        transparent: true,
        opacity: index === 7 ? 0.95 : 0.74,
      });
      const mesh = new Mesh(nodeGeometry, material);
      mesh.position.set(...position);
      mesh.userData.offset = index * 0.7;
      mesh.userData.baseY = position[1];
      world.add(mesh);
      return mesh;
    });

    const links = [
      [0, 1],
      [0, 6],
      [1, 7],
      [2, 7],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [4, 7],
      [0, 7],
    ];
    const lineMaterial = new LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.3,
    });
    links.forEach(([from, to]) => {
      const geometry = new BufferGeometry().setFromPoints([
        nodes[from].position,
        nodes[to].position,
      ]);
      world.add(new Line(geometry, lineMaterial));
    });

    const cardMaterial = new MeshBasicMaterial({
      color: 0x93c5fd,
      wireframe: true,
      transparent: true,
      opacity: 0.24,
    });
    const cards = [
      { position: [-3.35, 0.1, -0.6], scale: [1.25, 0.78, 0.08] },
      { position: [3.1, -0.45, -0.7], scale: [1.1, 0.68, 0.08] },
      { position: [0.65, 2.7, -1.1], scale: [1.4, 0.52, 0.08] },
    ].map((item) => {
      const card = new Mesh(new BoxGeometry(...item.scale), cardMaterial);
      card.position.set(...item.position);
      world.add(card);
      return card;
    });

    const particleCount = 420;
    const particles = new Float32Array(particleCount * 3);
    for (let index = 0; index < particleCount; index += 1) {
      particles[index * 3] = (Math.random() - 0.5) * 14;
      particles[index * 3 + 1] = (Math.random() - 0.5) * 10;
      particles[index * 3 + 2] = (Math.random() - 0.5) * 7 - 1;
    }
    const particleGeometry = new BufferGeometry();
    particleGeometry.setAttribute(
      "position",
      new BufferAttribute(particles, 3),
    );
    const particleCloud = new Points(
      particleGeometry,
      new PointsMaterial({
        color: 0x93c5fd,
        size: 0.025,
        transparent: true,
        opacity: 0.55,
      }),
    );
    scene.add(particleCloud);

    const pointer = { x: 0, y: 0 };
    const onPointerMove = (event) => {
      const rect = host.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 0.34;
      pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 0.22;
    };
    host.addEventListener("pointermove", onPointerMove);

    const resize = () => {
      const { clientWidth, clientHeight } = host;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / Math.max(clientHeight, 1);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const clock = new Clock();
    let frameId;
    const render = () => {
      const elapsed = clock.getElapsedTime();
      world.rotation.y += (pointer.x - world.rotation.y) * 0.025;
      world.rotation.x += (-pointer.y - world.rotation.x) * 0.025;
      if (!reducedMotion) {
        core.rotation.y = elapsed * 0.22;
        core.rotation.x = elapsed * 0.12;
        coreHalo.rotation.y = -elapsed * 0.12;
        particleCloud.rotation.y = elapsed * 0.01;
        nodes.forEach((node) => {
          node.rotation.y = elapsed;
          node.position.y =
            node.userData.baseY +
            Math.sin(elapsed * 1.3 + node.userData.offset) * 0.045;
        });
        cards.forEach((card, index) => {
          card.rotation.y = Math.sin(elapsed * 0.35 + index) * 0.12;
        });
      }
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      host.removeEventListener("pointermove", onPointerMove);
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material))
          object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div aria-hidden="true" className="absolute inset-0" ref={hostRef} />;
}

export default AuthScene;
