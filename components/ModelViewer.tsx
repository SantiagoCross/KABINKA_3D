"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLLoader } from "three/examples/jsm/loaders/VRMLLoader.js";

type Part = { id: string; name: string; visible: boolean; size?: [number,number,number] };
type Props = { modelUrl: string | null; format: string; measureMode: boolean; onParts: (parts: Part[]) => void; onMeasure: (value: string) => void };

export default function ModelViewer({ modelUrl, format, measureMode, onParts, onMeasure }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<{fit:()=>void;reset:()=>void}|null>(null);
  const measureRef = useRef<{enabled:boolean;points:THREE.Vector3[]}>({enabled:false,points:[]});

  useEffect(() => { measureRef.current.enabled = measureMode; measureRef.current.points = []; }, [measureMode]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f2f5f9");
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100000);
    camera.position.set(700, 600, 900);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8995a5, 2));
    const light = new THREE.DirectionalLight(0xffffff, 2.3); light.position.set(2,4,3); light.castShadow=true; scene.add(light);
    const floor = new THREE.GridHelper(1000, 50, "#aab8c9", "#d8e0e9"); scene.add(floor);
    const modelRoot = new THREE.Group(); scene.add(modelRoot);
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const points: THREE.Vector3[] = [];
    let measureLine: THREE.Line | null = null;
    let measureDots: THREE.Mesh[] = [];
    let loaded = false;

    function fit() {
      const box = new THREE.Box3().setFromObject(modelRoot);
      if (box.isEmpty()) return;
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const max = Math.max(size.x,size.y,size.z,1);
      camera.position.copy(center).add(new THREE.Vector3(max*1.45,max*1.1,max*1.6));
      camera.near = Math.max(max/10000,0.01); camera.far = max*100; camera.updateProjectionMatrix();
      controls.target.copy(center); controls.update();
      floor.position.y = box.min.y;
    }
    function reset() { camera.position.set(700,600,900); controls.target.set(0,0,0); controls.update(); }
    apiRef.current = {fit,reset};

    function publishParts() {
      const list: Part[] = [];
      modelRoot.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          const box = new THREE.Box3().setFromObject(obj);
          const size = box.getSize(new THREE.Vector3());
          const id = obj.userData.partId || obj.uuid;
          obj.userData.partId = id;
          list.push({id,name:obj.name || `Деталь ${list.length+1}`,visible:obj.visible,size:[size.x,size.y,size.z]});
        }
      });
      onParts(list);
    }

    function prepare(object: THREE.Object3D) {
      object.traverse(child => {
        if (child instanceof THREE.Mesh) {
          if (!child.material || (Array.isArray(child.material) && child.material.length===0)) child.material = new THREE.MeshStandardMaterial({color:"#c8d6e5",roughness:.7});
          child.castShadow=true; child.receiveShadow=true;
          if (!child.name) child.name = `Деталь ${child.id}`;
        }
      });
      modelRoot.add(object);
      fit(); publishParts(); loaded=true;
    }

    async function load() {
      if (!modelUrl) {
        const sample = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({color:"#d8e2ed",roughness:.65});
        const make=(w:number,h:number,d:number,x:number,y:number,z:number)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.name="Демонстрационная панель";sample.add(m);};
        make(3200,2100,80,0,1050,-1500); make(80,2100,1500,-1560,1050,-750); make(80,2100,1500,1560,1050,-750); prepare(sample); return;
      }
      try {
        const ext = format.toLowerCase();
        if (ext==="obj" || ext==="b3d" || ext==="fr3d") {
          const obj = await new OBJLoader().loadAsync(modelUrl); prepare(obj);
        } else if (ext==="stl") {
          const geometry = await new STLLoader().loadAsync(modelUrl);
          const mesh = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:"#b8c8d9",metalness:.12,roughness:.55})); mesh.name="STL-модель"; prepare(mesh);
        } else if (ext==="wrl" || ext==="vrml") {
          const object = await new VRMLLoader().loadAsync(modelUrl); prepare(object);
        } else if (ext==="glb" || ext==="gltf") {
          const gltf = await new GLTFLoader().loadAsync(modelUrl); prepare(gltf.scene);
        }
      } catch(error) { console.error("Model load failed",error); }
    }
    void load();

    function click(event: PointerEvent) {
      if (!measureRef.current.enabled || !loaded) return;
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
      raycaster.setFromCamera(pointer,camera);
      const hits=raycaster.intersectObject(modelRoot,true);
      if (!hits.length) return;
      const point=hits[0].point.clone(); points.push(point);
      const dot=new THREE.Mesh(new THREE.SphereGeometry(5,12,12),new THREE.MeshBasicMaterial({color:"#1672d3"})); dot.position.copy(point); scene.add(dot); measureDots.push(dot);
      if(points.length===2) {
        const a=points[0],b=points[1],distance=a.distanceTo(b);
        const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color:"#1672d3"})); scene.add(line); measureLine=line;
        onMeasure(`${distance.toFixed(1)} мм`);
        points.length=0;
        window.setTimeout(()=>{if(measureLine){scene.remove(measureLine);measureLine.geometry.dispose();measureLine=null;}measureDots.forEach(d=>{scene.remove(d);d.geometry.dispose();});measureDots=[];},5000);
      }
    }
    renderer.domElement.addEventListener("pointerdown",click);
    const visibility=(event:Event)=>{const {id,visible}= (event as CustomEvent).detail;modelRoot.traverse(o=>{if(o.userData.partId===id)o.visible=visible;});};
    const visibilityAll=(event:Event)=>{const ids=new Set((event as CustomEvent).detail.ids);modelRoot.traverse(o=>{if(o instanceof THREE.Mesh)o.visible=ids.has(o.userData.partId);});};
    const select=(event:Event)=>{const {id}= (event as CustomEvent).detail;modelRoot.traverse(o=>{if(o instanceof THREE.Mesh){const active=o.userData.partId===id;const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{if("emissive" in m){const material=m as THREE.MeshStandardMaterial;material.emissive.set(active?"#245b9b":"#000000");material.emissiveIntensity=active?.22:0;}});}});};
    const fitEvent=()=>fit(),resetEvent=()=>reset();
    window.addEventListener("kabinka3d:visibility",visibility);window.addEventListener("kabinka3d:visibility-all",visibilityAll);window.addEventListener("kabinka3d:select",select);window.addEventListener("kabinka3d:fit",fitEvent);window.addEventListener("kabinka3d:reset",resetEvent);
    const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);}; resize();
    const observer=new ResizeObserver(resize);observer.observe(host);
    let frame=0;const animate=()=>{frame=requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);};animate();
    return()=>{cancelAnimationFrame(frame);observer.disconnect();renderer.domElement.removeEventListener("pointerdown",click);window.removeEventListener("kabinka3d:visibility",visibility);window.removeEventListener("kabinka3d:visibility-all",visibilityAll);window.removeEventListener("kabinka3d:select",select);window.removeEventListener("kabinka3d:fit",fitEvent);window.removeEventListener("kabinka3d:reset",resetEvent);controls.dispose();renderer.dispose();host.removeChild(renderer.domElement);scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});};
  }, [modelUrl,format,onParts,onMeasure]);

  return <div className="viewer-canvas" ref={hostRef}><div className="viewer-hint">ЛКМ — вращение · Колесо — масштаб · ПКМ — панорама</div></div>;
}
