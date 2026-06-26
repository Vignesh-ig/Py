"use client";

import {
  Plus,
  Crop,
  Sparkles,
  Search,
  Image,
  Video,
  Music,
  LayoutGrid,
  Clock,
} from "lucide-react";
import { useState } from "react";
import { useFlowStore } from "@/store/useFlowStore";
import { useReactFlow } from "reactflow";

const CATEGORIES = [
  { id: "recent", label: "Recent", icon: Clock },
  { id: "image", label: "Image", icon: Image },
  { id: "video", label: "Video", icon: Video },
  { id: "audio", label: "Audio", icon: Music },
  { id: "others", label: "Others", icon: LayoutGrid },
] as const;

const NODES_LIST = [
  {
    type: "CropImageNode",
    label: "Crop Image",
    category: "image",
    icon: <Crop className="w-4 h-4 text-emerald-400" />,
    desc: "Resize and crop images",
    functional: true,
  },
  {
    type: "GeminiNode",
    label: "Gemini 3.1 Pro",
    category: "others",
    icon: <Sparkles className="w-4 h-4 text-blue-400" />,
    desc: "Google Multimodal LLM",
    functional: true,
  },
  {
    type: "GeminiNode",
    label: "Seedance 2.0",
    category: "video",
    icon: <Video className="w-4 h-4 text-purple-400" />,
    desc: "Video generation (preview)",
    functional: false,
  },
  {
    type: "GeminiNode",
    label: "ElevenLabs TTS",
    category: "audio",
    icon: <Music className="w-4 h-4 text-orange-400" />,
    desc: "Text to speech (preview)",
    functional: false,
  },
];

export function BottomToolbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("recent");
  const addNode = useFlowStore((s) => s.addNode);
  const { project } = useReactFlow();

  const handleAddNode = (type: string, label: string) => {
    const position = project({
      x: window.innerWidth / 2 - 100,
      y: window.innerHeight / 2 - 100,
    });

    addNode({
      id: `node_${Date.now()}`,
      type,
      position,
      deletable: true,
      data: {
        label,
        ...(type === "GeminiNode"
          ? { model: "gemini-3.1-pro-preview", systemPrompt: "" }
          : {}),
        ...(type === "CropImageNode"
          ? { x: "0", y: "0", width: "100", height: "100" }
          : {}),
      },
    });
    setIsOpen(false);
    setSearch("");
  };

  const filteredNodes = NODES_LIST.filter((n) => {
    const matchesSearch =
      n.label.toLowerCase().includes(search.toLowerCase()) ||
      n.desc.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      activeCategory === "recent"
        ? n.functional
        : activeCategory === "others"
          ? n.category === "others"
          : n.category === activeCategory;
    return matchesSearch && (search ? true : matchesCategory);
  });

  return (
    <div className="relative bottom-4 pointer-events-auto">
      {isOpen && (
        <div className="absolute bottom-full mb-4 left-1/2 -translate-x-1/2 w-[420px] bg-white border border-gray-200 shadow-2xl rounded-xl overflow-hidden animate-in fade-in slide-in-from-bottom-4">
          <div className="p-3 border-b border-gray-100 flex items-center gap-2 bg-gray-50">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              autoFocus
              type="text"
              placeholder="Search nodes..."
              className="bg-transparent border-none outline-none text-sm text-gray-900 w-full placeholder:text-gray-400"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex border-b border-gray-100 overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeCategory === cat.id
                    ? "text-indigo-600 border-b-2 border-indigo-500 bg-indigo-50/50"
                    : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                }`}
              >
                <cat.icon className="w-3.5 h-3.5" />
                {cat.label}
              </button>
            ))}
          </div>

          <div className="max-h-64 overflow-y-auto p-2">
            {filteredNodes.length > 0 ? (
              filteredNodes.map((node) => (
                <button
                  key={`${node.type}-${node.label}`}
                  onClick={() =>
                    node.functional && handleAddNode(node.type, node.label)
                  }
                  disabled={!node.functional}
                  className="flex items-start gap-3 w-full p-2 hover:bg-gray-50 rounded-lg transition-colors text-left disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <div className="bg-gray-50 p-2 rounded border border-gray-100">
                    {node.icon}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-900">
                      {node.label}
                    </div>
                    <div className="text-xs text-gray-500">{node.desc}</div>
                  </div>
                </button>
              ))
            ) : (
              <div className="text-center py-4 text-sm text-gray-400">
                No nodes found
              </div>
            )}
          </div>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        className="bg-[#9333ea] hover:bg-[#7e22ce] text-white rounded-full w-12 h-12 flex items-center justify-center shadow-lg shadow-purple-500/20 transition-all active:scale-95 mx-auto"
      >
        <Plus
          className={`w-6 h-6 transition-transform ${isOpen ? "rotate-45" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[-1]"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
