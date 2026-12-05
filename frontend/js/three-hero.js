/* Scène 3D interactive (Three.js WebGL + repli Canvas 3D temps réel) pour la page d'accueil Taskly */
(function () {
  function initCanvasFallback3D(canvas, host) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 1200, h = 600;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = host.clientWidth || window.innerWidth;
      h = host.clientHeight || 580;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let mx = 0, my = 0, scrollY = 0;
    window.addEventListener('pointermove', e => {
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    window.addEventListener('scroll', () => { scrollY = Math.min(window.scrollY / 650, 1); }, { passive: true });

    // Cubes & cartes projetés en vraie perspective 3D
    const cubes = [
      { x: -4.2, y: 1.4, z: 0.4, s: 0.55, color: '#2f7158', phase: 0.2 },
      { x: 4.3, y: -1.3, z: 0.8, s: 0.48, color: '#153d34', phase: 1.5 },
      { x: -3.5, y: -1.8, z: -0.6, s: 0.42, color: '#d4ee8b', phase: 2.7 },
      { x: 3.7, y: 1.7, z: -0.4, s: 0.5, color: '#2f7158', phase: 3.9 }
    ];

    const verts = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
    ];
    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ];

    const project = (vx, vy, vz) => {
      const fov = 420;
      const dist = 8.5 + vz;
      const scale = fov / Math.max(1, dist);
      return [w / 2 + vx * scale, h / 2 + vy * scale, scale];
    };

    const start = performance.now();
    const render = now => {
      const t = (now - start) * 0.001;
      ctx.clearRect(0, 0, w, h);

      // Anneaux orbitaux en perspective
      ctx.save();
      ctx.translate(w / 2 + mx * 14, h / 2 - scrollY * 35 + my * 10);
      ctx.rotate(t * 0.06 + mx * 0.1);
      ctx.strokeStyle = 'rgba(47, 113, 88, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.min(w * 0.36, 460), Math.min(h * 0.28, 170), 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.min(w * 0.44, 560), Math.min(h * 0.2, 130), -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Cubes 3D wireframe + faces légères
      cubes.forEach(c => {
        const ax = t * 0.55 + c.phase - my * 0.4;
        const ay = t * 0.7 + c.phase + mx * 0.5;
        const cx = Math.cos(ax), sx = Math.sin(ax);
        const cy = Math.cos(ay), sy = Math.sin(ay);
        const dy = Math.sin(t * 1.1 + c.phase) * 0.22 - scrollY * 0.7;

        const pts = verts.map(([x, y, z]) => {
          const rx = x * cy - z * sy;
          const rz = x * sy + z * cy;
          const ry = y * cx - rz * sx;
          const fz = y * sx + rz * cx;
          return project(c.x + rx * c.s + mx * 0.35, c.y + ry * c.s + dy, c.z + fz * c.s);
        });

        ctx.strokeStyle = c.color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        edges.forEach(([a, b]) => {
          ctx.moveTo(pts[a][0], pts[a][1]);
          ctx.lineTo(pts[b][0], pts[b][1]);
        });
        ctx.stroke();
        ctx.globalAlpha = 1;
      });

      if (!document.hidden) requestAnimationFrame(render);
    };
    requestAnimationFrame(render);
  }

  function initHero3D() {
    const canvas = document.getElementById('hero3dCanvas');
    if (!canvas) return;
    const host = canvas.parentElement;

    if (typeof THREE === 'undefined') {
      initCanvasFallback3D(canvas, host);
      return;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      initCanvasFallback3D(canvas, host);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.2, 12.5);

    const resize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || 580;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    scene.add(new THREE.AmbientLight(0xf6f8f2, 1.35));
    const keyLight = new THREE.DirectionalLight(0xd4ee8b, 1.8);
    keyLight.position.set(6, 8, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x2f7158, 1.4);
    rimLight.position.set(-7, -4, 5);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    const matDark = new THREE.MeshPhysicalMaterial({ color: 0x153d34, roughness: 0.28, metalness: 0.15, clearcoat: 0.5 });
    const matGreen = new THREE.MeshPhysicalMaterial({ color: 0x2f7158, roughness: 0.35, metalness: 0.1, clearcoat: 0.4 });
    const matLime = new THREE.MeshPhysicalMaterial({ color: 0xd4ee8b, roughness: 0.22, metalness: 0.08, clearcoat: 0.7 });
    const matGlass = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.12, metalness: 0.02, transparent: true, opacity: 0.72, clearcoat: 0.9
    });
    const wireMat = new THREE.LineBasicMaterial({ color: 0x2f7158, transparent: true, opacity: 0.22 });

    const cards = [];
    const specs = [
      { x: -4.9, y: 1.5, z: -0.6, rx: 0.22, ry: 0.45, mat: matGlass, w: 1.7, h: 1.1, d: 0.14 },
      { x: -4.3, y: -1.6, z: 0.6, rx: -0.18, ry: 0.38, mat: matLime, w: 1.35, h: 0.9, d: 0.14 },
      { x: 4.8, y: 1.65, z: 0.2, rx: 0.15, ry: -0.45, mat: matDark, w: 1.6, h: 1.05, d: 0.14 },
      { x: 4.4, y: -1.45, z: -0.5, rx: -0.22, ry: -0.35, mat: matGlass, w: 1.8, h: 1.15, d: 0.14 },
      { x: -3.2, y: 2.75, z: -2.2, rx: 0.3, ry: 0.2, mat: matGreen, w: 0.9, h: 0.9, d: 0.9, isCube: true },
      { x: 3.4, y: -2.55, z: -1.8, rx: -0.25, ry: -0.3, mat: matLime, w: 0.72, h: 0.72, d: 0.72, isCube: true }
    ];

    specs.forEach((s, idx) => {
      const geo = new THREE.BoxGeometry(s.w, s.h, s.d);
      const mesh = new THREE.Mesh(geo, s.mat);
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.set(s.rx, s.ry, 0);

      const edges = new THREE.EdgesGeometry(geo);
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
        color: s.mat === matDark ? 0xd4ee8b : 0x153d34,
        transparent: true,
        opacity: 0.18
      }));
      mesh.add(line);

      if (!s.isCube && s.mat === matGlass) {
        const pill = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.04), matLime);
        pill.position.set(-s.w * 0.25, s.h * 0.25, s.d * 0.65);
        mesh.add(pill);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(s.w * 0.68, 0.08, 0.03), matDark);
        bar.position.set(0, -0.05, s.d * 0.6);
        mesh.add(bar);
      }

      root.add(mesh);
      cards.push({ mesh, base: { ...s }, phase: idx * 1.15 });
    });

    const ringGeo = new THREE.TorusGeometry(4.4, 0.014, 12, 96);
    const ring1 = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x2f7158, transparent: true, opacity: 0.18 }));
    ring1.rotation.set(Math.PI / 2.4, 0.25, 0);
    root.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.012, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0xa8be96, transparent: true, opacity: 0.25 })
    );
    ring2.rotation.set(Math.PI / 2.1, -0.35, 0);
    root.add(ring2);

    const pCount = 70;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 14;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 8;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1.5;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0x2f7158, size: 0.065, transparent: true, opacity: 0.38 }));
    root.add(particles);

    const linePts = cards.slice(0, 4).map(c => c.mesh.position);
    const connGeo = new THREE.BufferGeometry().setFromPoints([linePts[0], linePts[2], linePts[1], linePts[3]]);
    const connLines = new THREE.LineSegments(connGeo, wireMat);
    root.add(connLines);

    let targetX = 0, targetY = 0, curX = 0, curY = 0, scrollRatio = 0;
    window.addEventListener('pointermove', e => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });

    window.addEventListener('scroll', () => {
      scrollRatio = Math.min(window.scrollY / 700, 1);
    }, { passive: true });

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      curX += (targetX - curX) * 0.055;
      curY += (targetY - curY) * 0.055;

      root.rotation.y = curX * 0.22 + Math.sin(t * 0.2) * 0.04;
      root.rotation.x = -curY * 0.12 - scrollRatio * 0.18;
      root.position.y = -scrollRatio * 0.85;

      cards.forEach(c => {
        c.mesh.position.y = c.base.y + Math.sin(t * 0.9 + c.phase) * 0.22;
        c.mesh.rotation.x = c.base.rx + Math.cos(t * 0.65 + c.phase) * 0.07 - curY * 0.12;
        c.mesh.rotation.y = c.base.ry + Math.sin(t * 0.55 + c.phase) * 0.09 + curX * 0.15;
      });

      ring1.rotation.z = t * 0.08;
      ring2.rotation.z = -t * 0.06;
      particles.rotation.y = t * 0.03;

      renderer.render(scene, camera);
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelAnimationFrame(rafId);
      else animate();
    });

    animate();
  }

  function bindTilt3D(selector = '.tilt-3d') {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll(selector).forEach(el => {
      if (el.dataset.tiltBound) return;
      el.dataset.tiltBound = '1';
      const max = parseFloat(el.dataset.tiltMax || '8');
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const rx = (0.5 - py) * max * 2;
        const ry = (px - 0.5) * max * 2;
        el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
        el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
        el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      });
    });
  }

  window.Taskly3D = { initHero3D, bindTilt3D };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => bindTilt3D('.tilt-3d'));
  } else {
    bindTilt3D('.tilt-3d');
  }
})();
