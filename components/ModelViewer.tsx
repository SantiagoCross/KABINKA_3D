"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export default function ModelViewer() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f2f5f9");

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1000);
    camera.position.set(7, 6, 9);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 1.2, 0);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8995a5, 2));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(5, 9, 6);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: "#e4e9f0", roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.03;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(20, 20, "#bdc7d4", "#d5dce5");
    grid.position.y = -0.02;
    scene.add(grid);

    // Temporary sample geometry: replace with imported BAZIS model data.
    const group = new THREE.Group();
    const panelMaterial = new THREE.MeshStandardMaterial({ color: "#d9e3ef", roughness: 0.72 });
    const darkMaterial = new THREE.MeshStandardMaterial({ color: "#73869d", roughness: 0.55 });

    function panel(width: number, height: number, depth: number, x: number, y: number, z: number, material = panelMaterial) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // Illustrative partition/cubicle layout, not a model imported from B3D.
    panel(3.2, 2.1, 0.08, 0, 1.05, -1.5);
    panel(0.08, 2.1, 1.5, -1.56, 1.05, -0.75);
    panel(0.08, 2.1, 1.5, 1.56, 1.05, -0.75);
    panel(0.9, 1.95, 0.06, -0.55, 0.98, -0.35, darkMaterial);
    panel(0.9, 1.95, 0.06, 0.55, 0.98, -0.35, darkMaterial);
    panel(0.08, 0.12, 0.08, -1.56, 0.12, -0.75, darkMaterial);
    panel(0.08, 0.12, 0.08, 1.56, 0.12, -0.75, darkMaterial);
    scene.add(group);

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
    };
  }, []);

  return (
    <div className="viewer-canvas" ref={hostRef}>
      <div className="viewer-hint">Перетаскивайте мышью · Колесо — масштаб · Правая кнопка — перемещение</div>
    </div>
  );
}
