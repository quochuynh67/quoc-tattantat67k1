import React, { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, OrbitControls, RoundedBox, Text } from "@react-three/drei";
import * as THREE from "three";
import "../styles/agri-world.css";

const FISH_COLORS = ["#e7ad39", "#f3c767", "#d99027", "#ffd98a"];

function Fish({ seed, selected, onSelect }) {
  const ref = useRef();
  const data = useMemo(() => ({
    radius: 1.2 + (seed % 7) * 0.18,
    speed: 0.18 + (seed % 5) * 0.035,
    phase: seed * 1.73,
    height: -0.8 + (seed % 4) * 0.32,
    scale: 0.11 + (seed % 3) * 0.018,
  }), [seed]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime() * data.speed + data.phase;
    ref.current.position.set(Math.cos(t) * data.radius, data.height + Math.sin(t * 2.1) * 0.12, Math.sin(t) * data.radius * 0.55);
    ref.current.rotation.y = -t + Math.PI / 2;
    ref.current.rotation.z = Math.sin(t * 3) * 0.06;
  });

  return (
    <group ref={ref} scale={selected ? data.scale * 1.35 : data.scale} onClick={(e) => { e.stopPropagation(); onSelect(seed); }}>
      <mesh castShadow>
        <sphereGeometry args={[1, 16, 10]} />
        <meshStandardMaterial color={FISH_COLORS[seed % FISH_COLORS.length]} roughness={0.55} />
      </mesh>
      <mesh position={[-1.1, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.62, 0.9, 3]} />
        <meshStandardMaterial color="#c77b20" />
      </mesh>
      <mesh position={[0.1, 0.8, 0]} rotation={[0, 0, -0.25]}>
        <coneGeometry args={[0.3, 0.65, 3]} />
        <meshStandardMaterial color="#db9429" />
      </mesh>
      <mesh position={[0.78, 0.22, 0.55]}>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshBasicMaterial color="#111827" />
      </mesh>
    </group>
  );
}

function Pond({ selectedFish, onSelectFish, feeding }) {
  return (
    <group>
      <mesh position={[0, -1.05, 0]} receiveShadow>
        <cylinderGeometry args={[3.65, 3.85, 0.8, 64]} />
        <meshStandardMaterial color="#9b6f43" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.61, 0]}>
        <cylinderGeometry args={[3.42, 3.42, 0.08, 64]} />
        <meshPhysicalMaterial color="#1789a5" transparent opacity={0.72} roughness={0.12} metalness={0.08} transmission={0.18} />
      </mesh>
      {Array.from({ length: 26 }, (_, i) => (
        <Fish key={i} seed={i + 1} selected={selectedFish === i + 1} onSelect={onSelectFish} />
      ))}
      {feeding && Array.from({ length: 18 }, (_, i) => (
        <Float key={i} speed={2 + (i % 4)} floatIntensity={0.4}>
          <mesh position={[(i % 6 - 2.5) * 0.38, -0.38, (Math.floor(i / 6) - 1) * 0.42]}>
            <sphereGeometry args={[0.025, 6, 6]} />
            <meshStandardMaterial color="#f2ce73" />
          </mesh>
        </Float>
      ))}
      <mesh position={[0, -0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.5, 3.82, 64]} />
        <meshStandardMaterial color="#eef4dc" />
      </mesh>
    </group>
  );
}

function FarmScene({ selectedFish, onSelectFish, feeding }) {
  return (
    <>
      <color attach="background" args={["#b9e5ee"]} />
      <fog attach="fog" args={["#b9e5ee", 10, 24]} />
      <ambientLight intensity={1.25} />
      <directionalLight position={[6, 10, 5]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} />
      <Pond selectedFish={selectedFish} onSelectFish={onSelectFish} feeding={feeding} />
      <mesh position={[0, -1.53, 0]} receiveShadow>
        <cylinderGeometry args={[8.5, 8.5, 0.12, 64]} />
        <meshStandardMaterial color="#7eaa58" />
      </mesh>
      <RoundedBox args={[1.5, 1.45, 1.25]} radius={0.08} position={[-4.8, -0.72, -1.8]} castShadow>
        <meshStandardMaterial color="#e9c27e" />
      </RoundedBox>
      <mesh position={[-4.8, 0.25, -1.8]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[1.35, 0.9, 4]} />
        <meshStandardMaterial color="#91513c" />
      </mesh>
      <Text position={[-4.8, -0.45, -1.15]} fontSize={0.19} color="#3d2d24" anchorX="center">TRẠM QUAN TRẮC</Text>
      <group position={[3.9, -0.63, -2.1]}>
        <mesh castShadow><cylinderGeometry args={[0.09, 0.09, 2.1, 12]} /><meshStandardMaterial color="#d8e0de" /></mesh>
        <mesh position={[0, 1.0, 0]} rotation={[0.15, 0, 0]}><boxGeometry args={[1.15, 0.06, 0.7]} /><meshStandardMaterial color="#25537a" metalness={0.5} /></mesh>
      </group>
      <Environment preset="park" />
      <OrbitControls makeDefault minDistance={5.5} maxDistance={12} maxPolarAngle={Math.PI / 2.05} target={[0, -0.45, 0]} />
    </>
  );
}

const metricTone = (value, type) => {
  if (type === "oxygen") return value >= 5 ? "good" : value >= 3.5 ? "warn" : "danger";
  if (type === "ph") return value >= 6.5 && value <= 8.5 ? "good" : "warn";
  return "good";
};

export default function AgriWorld3D() {
  const [day, setDay] = useState(42);
  const [oxygen, setOxygen] = useState(5.8);
  const [feeding, setFeeding] = useState(false);
  const [selectedFish, setSelectedFish] = useState(null);
  const [notice, setNotice] = useState("Mọi chỉ số đang trong ngưỡng an toàn.");

  const feedFish = () => {
    if (feeding) return;
    setFeeding(true);
    setOxygen((v) => Math.max(2.8, +(v - 0.2).toFixed(1)));
    setNotice("Đã rải 18,5 kg thức ăn. Theo dõi phản ứng đàn cá trong 20 phút.");
    window.setTimeout(() => setFeeding(false), 3200);
  };

  const nextDay = () => {
    setDay((d) => d + 1);
    setOxygen((v) => +(Math.min(6.4, v + 0.1).toFixed(1)));
    setNotice("Đã mô phỏng sang ngày tiếp theo. Khối lượng đàn tăng khoảng 1,8%.");
  };

  return (
    <div className="agri-world">
      <header className="agri-topbar">
        <div className="agri-brand"><span className="brand-mark">N</span><div><strong>NÔNG NGHIỆP SỐ</strong><small>Đồng bằng sông Cửu Long</small></div></div>
        <div className="season"><span>Vụ nuôi cá tra 2026</span><strong>Ngày {day}/180</strong></div>
        <div className="top-actions"><button aria-label="Thông báo">●</button><div className="farmer-avatar">ND</div><div><strong>Chú Tư Minh</strong><small>Hộ nuôi mẫu</small></div></div>
      </header>

      <main className="agri-layout">
        <section className="world-stage">
          <Canvas shadows camera={{ position: [7, 5.5, 7], fov: 43 }} dpr={[1, 1.5]}>
            <Suspense fallback={null}><FarmScene selectedFish={selectedFish} onSelectFish={setSelectedFish} feeding={feeding} /></Suspense>
          </Canvas>
          <div className="stage-title"><span>AO NUÔI 01 · 3.200 M²</span><strong>Khu nuôi cá tra thương phẩm</strong></div>
          <div className="camera-help">Kéo để xoay · Cuộn để phóng to · Chạm vào cá để kiểm tra</div>
          {selectedFish && <div className="fish-card"><button onClick={() => setSelectedFish(null)}>×</button><span>CÁ THỂ #{String(selectedFish).padStart(3, "0")}</span><strong>Ước tính 428 g</strong><small>Tăng trưởng tốt · Không phát hiện dấu hiệu bất thường</small></div>}
          <div className="quick-actions">
            <button className="feed-button" onClick={feedFish} disabled={feeding}><span>◉</span>{feeding ? "ĐANG CHO ĂN..." : "CHO CÁ ĂN"}</button>
            <button onClick={nextDay}><span>↗</span>MÔ PHỎNG +1 NGÀY</button>
          </div>
        </section>

        <aside className="control-panel">
          <div className="panel-heading"><div><small>TRUNG TÂM ĐIỀU KHIỂN</small><h1>Ao nuôi 01</h1></div><span className="live-dot">TRỰC TIẾP</span></div>
          <div className={`system-notice ${oxygen < 4 ? "critical" : ""}`}><span>✓</span><p><strong>{oxygen < 4 ? "Cần xử lý oxy" : "Hệ thống ổn định"}</strong>{notice}</p></div>

          <section className="metrics-section">
            <div className="section-label"><span>MÔI TRƯỜNG NƯỚC</span><small>Cập nhật 2 phút trước</small></div>
            <div className="metric-grid">
              <article><span>NHIỆT ĐỘ</span><strong>29,2<em>°C</em></strong><small className="good">● Tối ưu</small></article>
              <article><span>pH</span><strong>7,4</strong><small className={metricTone(7.4, "ph")}>● Tốt</small></article>
              <article><span>OXY HÒA TAN</span><strong>{oxygen.toFixed(1)}<em>mg/L</em></strong><small className={metricTone(oxygen, "oxygen")}>● {oxygen >= 5 ? "An toàn" : "Cần chú ý"}</small></article>
              <article><span>ĐỘ TRONG</span><strong>32<em>cm</em></strong><small className="good">● Phù hợp</small></article>
            </div>
          </section>

          <section className="stock-section">
            <div className="section-label"><span>ĐÀN CÁ TRA</span><button>Tất cả chỉ số →</button></div>
            <div className="stock-main"><div><small>SỐ LƯỢNG ƯỚC TÍNH</small><strong>47.820 <em>con</em></strong></div><div className="survival"><span>95,6%</span><small>Tỷ lệ sống</small></div></div>
            <div className="progress"><i style={{ width: "46%" }} /></div>
            <div className="stock-stats"><div><small>Trọng lượng TB</small><strong>425 g</strong></div><div><small>Sinh khối</small><strong>20,3 tấn</strong></div><div><small>FCR hiện tại</small><strong>1,42</strong></div></div>
          </section>

          <section className="knowledge-card">
            <div className="book-icon">▤</div><div><small>KIẾN THỨC THỰC HÀNH</small><strong>Quản lý oxy hòa tan mùa nắng</strong><p>5 phút đọc · Viện Nghiên cứu NTTS II</p></div><button>ĐỌC →</button>
          </section>
          <p className="disclaimer">Dữ liệu trong bản demo là mô phỏng, không thay thế kết luận của kỹ sư thủy sản.</p>
        </aside>
      </main>
    </div>
  );
}
