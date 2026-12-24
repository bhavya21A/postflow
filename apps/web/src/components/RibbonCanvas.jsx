import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function RibbonCanvas() {
  const hostRef = useRef(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0, 8.8);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(host.clientWidth || 600, host.clientHeight || 520);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 4.2);
    key.position.set(-4, 5, 7); scene.add(key);
    const green = new THREE.PointLight(0x20e6a0, 55, 15, 2);
    green.position.set(4, 1, 3); scene.add(green);
    const shadow = new THREE.PointLight(0x07583e, 42, 16, 2);
    shadow.position.set(-4, -3, -2); scene.add(shadow);

    const segments = 300, across = 28;
    const positions = new Float32Array((segments + 1) * (across + 1) * 3);
    const indices = [];
    for (let i=0;i<segments;i++) for (let j=0;j<across;j++) {
      const a=i*(across+1)+j, b=a+across+1;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setIndex(indices);
    const material = new THREE.MeshStandardMaterial({color:'#079b6c',metalness:.62,roughness:.23,side:THREE.DoubleSide});
    const mesh = new THREE.Mesh(geometry,material);
    const group = new THREE.Group(); group.add(mesh); scene.add(group);
    const edgeMaterial = new THREE.LineBasicMaterial({color:0xc7ffe7,transparent:true,opacity:.82});
    const edgeGeometries = [new THREE.BufferGeometry(),new THREE.BufferGeometry()];
    edgeGeometries.forEach(g=>g.setAttribute('position',new THREE.BufferAttribute(new Float32Array((segments+1)*3),3)));
    edgeGeometries.forEach(g=>group.add(new THREE.Line(g,edgeMaterial)));

    const up=new THREE.Vector3(0,0,1), tangent=new THREE.Vector3(), side=new THREE.Vector3(), normal=new THREE.Vector3(), p=new THREE.Vector3(), q=new THREE.Vector3();
    const start=performance.now();
    let frame=0, width=host.clientWidth||600, height=host.clientHeight||520;
    const resize=()=>{
      width=host.clientWidth||600;height=host.clientHeight||520;
      camera.aspect=width/height;camera.position.z=width<520?9.5:8.8;
      camera.updateProjectionMatrix();renderer.setSize(width,height);
    };
    const observer=new ResizeObserver(resize);observer.observe(host);
    const path=(t,time)=>{
      const spin=time*.42, radius=1.42+.28*Math.cos(3*t+spin);
      return new THREE.Vector3(radius*Math.cos(2*t+spin*.18),1.12*Math.sin(2*t)+.25*Math.sin(3*t+spin),.92*Math.sin(3*t+spin*.7));
    };
    const render=now=>{
      const time=(now-start)/1000,pos=geometry.attributes.position.array;
      const lineA=edgeGeometries[0].attributes.position.array,lineB=edgeGeometries[1].attributes.position.array;
      for(let i=0;i<=segments;i++){
        const t=i/segments*Math.PI*2;
        p.copy(path(t,time));q.copy(path(t+.002,time));tangent.copy(q).sub(p).normalize();
        side.crossVectors(tangent,up).normalize();if(side.lengthSq()<.001)side.set(1,0,0);
        normal.crossVectors(tangent,side).normalize();
        const twist=1.15*Math.sin(t*1.5+time*1.35)+t*.52;
        const acrossAxis=side.clone().multiplyScalar(Math.cos(twist)).addScaledVector(normal,Math.sin(twist));
        const halfWidth=.31+.055*Math.sin(t*2-time*1.4);
        for(let j=0;j<=across;j++){
          const v=j/across-.5,fold=Math.sin(t*4-time*1.9+v*3.5)*.055,k=(i*(across+1)+j)*3;
          pos[k]=p.x+acrossAxis.x*(v*2*halfWidth)+normal.x*fold;
          pos[k+1]=p.y+acrossAxis.y*(v*2*halfWidth)+normal.y*fold;
          pos[k+2]=p.z+acrossAxis.z*(v*2*halfWidth)+normal.z*fold;
        }
        const a=i*3,left=i*(across+1)*3,right=(i*(across+1)+across)*3;
        lineA[a]=pos[left];lineA[a+1]=pos[left+1];lineA[a+2]=pos[left+2];
        lineB[a]=pos[right];lineB[a+1]=pos[right+1];lineB[a+2]=pos[right+2];
      }
      geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();
      edgeGeometries.forEach(g=>{g.attributes.position.needsUpdate=true;});
      group.rotation.y=Math.sin(time*.32)*.34;
      group.rotation.x=Math.cos(time*.25)*.17;
      group.rotation.z=Math.sin(time*.21)*.11;
      group.scale.setScalar(1+Math.sin(time*.8)*.035);
      renderer.render(scene,camera);
      if(!reduced)frame=requestAnimationFrame(render);
    };
    render(start);
    return ()=>{
      cancelAnimationFrame(frame);observer.disconnect();geometry.dispose();material.dispose();
      edgeGeometries.forEach(g=>g.dispose());edgeMaterial.dispose();renderer.dispose();
      if(renderer.domElement.parentNode===host)host.removeChild(renderer.domElement);
    };
  },[]);
  return <div className="pc-ribbon-canvas" ref={hostRef} aria-hidden="true"/>;
}
