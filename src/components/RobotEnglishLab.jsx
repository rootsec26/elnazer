// RobotEnglishLab.jsx
// A premium interactive 3D English learning scene using react-three-fiber, drei and Tailwind CSS.
// This component can be placed on the "Academic Levels" page.

import React, { useRef, useState, Suspense, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, useTexture, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

// ---------- Mock Data ----------
const audioSrc = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"; // placeholder audio

const readingPassage = `\
Technology has transformed how we learn. Modern classrooms use tablets, interactive whiteboards, and AI-powered tutoring systems.
Students can access vast libraries of knowledge at the click of a button, enabling personalized learning paths and real‑time feedback.
`;

const quizData = [
  {
    question: "What device allows students to draw and write in real time?",
    options: ["Smartphone", "Interactive whiteboard", "Desktop computer", "Printer"],
    answerIndex: 1,
  },
  {
    question: "Which technology provides personalized learning paths?",
    options: ["AI tutoring", "Radio", "Textbooks", "Chalk"],
    answerIndex: 0,
  },
];

// ---------- Helper Components ----------
function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />
      {/* Modal */}
      <div className="relative bg-white/20 backdrop-blur-md rounded-xl shadow-xl max-w-lg w-full p-6 mx-4 border border-white/30">
        <button
          className="absolute top-2 right-2 text-xl font-bold text-gray-800 hover:text-gray-600"
          onClick={onClose}
        >
          &times;
        </button>
        <h2 className="text-2xl font-semibold mb-4 text-gray-900">{title}</h2>
        <div className="text-gray-800" style={{ maxHeight: "60vh", overflowY: "auto" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function AudioPlayer({ src }) {
  return (
    <audio controls className="w-full mt-2">
      <source src={src} type="audio/mpeg" />
      Your browser does not support the audio element.
    </audio>
  );
}

function Quiz({ data }) {
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);

  const handleAnswer = (index) => {
    if (index === data[current].answerIndex) setScore((s) => s + 1);
    if (current + 1 < data.length) setCurrent((c) => c + 1);
    else setShowResult(true);
  };

  if (showResult) {
    return (
      <div className="text-center">
        <p className="text-xl font-bold">Your score: {score}/{data.length}</p>
        <button
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded"
          onClick={() => {
            setCurrent(0);
            setScore(0);
            setShowResult(false);
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  const q = data[current];
  return (
    <div>
      <p className="mb-2 font-medium">{q.question}</p>
      {q.options.map((opt, i) => (
        <button
          key={i}
          className="block w-full text-left py-2 px-3 my-1 rounded hover:bg-blue-100"
          onClick={() => handleAnswer(i)}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

// ---------- 3D Objects ----------
function BackgroundPlane() {
  const texture = useTexture(
    "https://png.pngtree.com/background/20230410/original/pngtree-robot-white-cute-robot-blue-light-background-picture-image_2380600.jpg"
  );

  const { size } = useThree(); // viewport size
  // Keep aspect ratio of image
  const aspect = texture.image.width / texture.image.height;
  const planeHeight = 10; // arbitrary world units
  const planeWidth = planeHeight * aspect;

  return (
    <mesh position={[0, 0, -5]}>
      <planeGeometry args={[planeWidth, planeHeight]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function FloatingBook() {
  const group = useRef();
  const coverTexture = useMemo(() => {
    // Create a canvas texture with the word ENGLISH
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1e3a8a"; // dark blue
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 80px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ENGLISH", canvas.width / 2, canvas.height / 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  // Animation: gentle float + slow spin
  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    group.current.position.y = Math.sin(t * 0.8) * 0.3; // up/down
    group.current.rotation.y = t * 0.2; // slow spin around Y axis
  });

  // Dimensions (world units)
  const coverThickness = 0.05;
  const coverWidth = 2.5;
  const coverHeight = 3.5;
  const pageThickness = 0.04;
  const pageWidth = coverWidth - 0.1;
  const pageHeight = coverHeight - 0.1;

  return (
    <group ref={group} position={[0, -1, 0]}>
      {/* Back cover */}
      <mesh position={[0, 0, -coverThickness / 2]}>
        <boxGeometry args={[coverWidth, coverHeight, coverThickness]} />
        <meshStandardMaterial color="#1e3a8a" />
      </mesh>
      {/* Front cover with texture */}
      <mesh position={[0, 0, coverThickness / 2]}>
        <boxGeometry args={[coverWidth, coverHeight, coverThickness]} />
        <meshStandardMaterial map={coverTexture} />
      </mesh>
      {/* Pages */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[pageWidth, pageHeight, pageThickness]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
    </group>
  );
}

// ---------- Pin Components ----------
function Pin({ position, label, onClick }) {
  return (
    <Html position={position} distanceFactor={1.5} transform>
      <button
        onClick={onClick}
        className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 shadow-lg hover:scale-110 transition transform"
        title={label}
      />
    </Html>
  );
}

export default function RobotEnglishLab() {
  const [activeModal, setActiveModal] = useState(null);

  return (
    <div className="relative w-full h-screen">
      {/* 3D Canvas */}
      <Canvas
        shadows
        camera={{ position: [0, 0, 10], fov: 45 }}
        className="absolute inset-0"
      >
        <ambientLight intensity={0.8} />
        <directionalLight position={[5, 10, 5]} intensity={0.5} />
        <Suspense fallback={null}>
          <BackgroundPlane />
          <FloatingBook />
          {/* Pins */}
          {/* Pin on robot head (approx coords) */}
          <Pin
            position={[-1, 2, -4]}
            label="Listening Practice"
            onClick={() => setActiveModal("listening")}
          />
          {/* Pin on book */}
          <Pin
            position={[0, -0.5, 0]}
            label="Reading Comprehension"
            onClick={() => setActiveModal("reading")}
          />
          {/* Pin on robot chest */}
          <Pin
            position={[0.8, 0.5, -4]}
            label="Vocabulary Quiz"
            onClick={() => setActiveModal("quiz")}
          />
          <OrbitControls enableZoom={false} enablePan={false} />
        </Suspense>
      </Canvas>
      {/* External link button */}
      <button
        onClick={() => window.open('http://localhost:3000', '_blank')}
        className="fixed bottom-4 right-4 bg-indigo-600 text-white py-2 px-4 rounded shadow-lg hover:bg-indigo-500 transition"
      >
        Open LMS
      </button>


      {/* Modals */}
      {activeModal === "listening" && (
        <Modal title="Listening Practice" onClose={() => setActiveModal(null)}>
          <p className="mb-2">Listen to the native speaker and read the transcription.</p>
          <AudioPlayer src={audioSrc} />
          <pre className="mt-2 whitespace-pre-wrap bg-white/30 p-2 rounded">
            {`[Transcription placeholder]
Hello, welcome to the English lab. This is a sample transcription of the audio.`}
          </pre>
        </Modal>
      )}
      {activeModal === "reading" && (
        <Modal title="Reading Comprehension" onClose={() => setActiveModal(null)}>
          <p className="mb-2">Read the passage below and notice the highlighted vocabulary.</p>
          <div className="bg-white/30 p-4 rounded">
            {readingPassage.split("\n").map((line, i) => (
              <p key={i} className="mb-1">
                {line.split(/(technology|modern|personalized|real‑time)/gi).map((seg, j) =>
                  /technology|modern|personalized|real‑time/i.test(seg) ? (
                    <span key={j} className="bg-yellow-200">{seg}</span>
                  ) : (
                    <span key={j}>{seg}</span>
                  )
                )}
              </p>
            ))}
          </div>
        </Modal>
      )}
      {activeModal === "quiz" && (
        <Modal title="Vocabulary Quiz" onClose={() => setActiveModal(null)}>
          <Quiz data={quizData} />
        </Modal>
      )}
    </div>
  );
}
