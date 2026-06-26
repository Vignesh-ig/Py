import { Handle, Position } from "reactflow";
import { useFlowStore } from "@/store/useFlowStore";
import {
  Sparkles,
  MoreHorizontal,
  ChevronDown,
  ChevronRight,
  Play,
  Upload,
  Plus,
  Loader2,
  CheckCircle2,
  XCircle,
  Video,
  Music,
  X,
} from "lucide-react";
import { useState, useRef } from "react";
import Markdown from "react-markdown";
import { useTransloaditUpload } from "@/lib/transloaditClient";

export function GeminiNode({
  id,
  data,
}: {
  id: string;
  data: Record<string, unknown>;
}) {
  const updateNodeData = useFlowStore((s) => s.updateNodeData);
  const nodeStatus = useFlowStore((s) => s.nodeRunStatuses[id]);
  const edges = useFlowStore((s) => s.edges);
  const runHandler = useFlowStore((s) => s.runHandler);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const { upload, uploading } = useTransloaditUpload();

  // Separate file-input refs for video and audio
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const status = nodeStatus?.status;
  const runOutput = nodeStatus?.output as Record<string, unknown> | undefined;
  const runInputs = nodeStatus?.inputs as Record<string, unknown> | undefined;
  const isRunning = status === "RUNNING";
  const isPending = status === "PENDING";

  const isConnected = (handleId: string) =>
    edges.some((e) => e.target === id && e.targetHandle === handleId);

  const updateField = (key: string, val: string) =>
    updateNodeData(id, { [key]: val });

  const handleRun = () => runHandler?.([id]);

  // ── Image upload ──────────────────────────────────────────────────────────
  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await upload(file, "image");
      updateField("imageUrl", url);
    } catch {
      const reader = new FileReader();
      reader.onloadend = () => {
        updateField("imageUrl", reader.result as string);
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  // ── Video upload ──────────────────────────────────────────────────────────
  const handleVideoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    try {
      const url = await upload(file, "video");
      updateField("videoUrl", url);
    } catch {
      // fallback: base64 for local preview and backend usage
      const reader = new FileReader();
      reader.onloadend = () => {
        updateField("videoUrl", reader.result as string);
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingVideo(false);
      e.target.value = "";
    }
  };

  // ── Audio upload ──────────────────────────────────────────────────────────
  const handleAudioChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    try {
      const url = await upload(file, "audio");
      updateField("audioUrl", url);
    } catch {
      const reader = new FileReader();
      reader.onloadend = () => {
        updateField("audioUrl", reader.result as string);
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingAudio(false);
      e.target.value = "";
    }
  };

  const videoUrl = data.videoUrl as string | undefined;
  const audioUrl = data.audioUrl as string | undefined;

  const wrapperClass =
    status === "SUCCESS"
      ? "border-green-400"
      : status === "FAILED"
        ? "border-red-400"
        : status === "RUNNING"
          ? "node-running"
          : status === "PENDING"
            ? "border-yellow-400"
            : "border-gray-100";

  return (
    <div
      className={`relative w-[320px] rounded-[16px] bg-white shadow-[0_4px_24px_rgba(0,0,0,0.06)] overflow-hidden border-2 transition-all duration-300 ${wrapperClass}`}
    >
      {/* Hidden file inputs */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleVideoChange}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleAudioChange}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageChange}
      />

      {/* Header */}
      <div className="px-5 py-4 flex justify-between items-center bg-white border-b border-gray-50 relative z-10">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span className="font-semibold text-gray-900 text-sm">
            Gemini 3.1 Pro
          </span>
          <div className="w-3 h-3 rounded-full border border-gray-300 text-[8px] flex items-center justify-center text-gray-400 ml-1">
            i
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status === "RUNNING" && (
            <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
          )}
          {status === "SUCCESS" && (
            <CheckCircle2 className="w-4 h-4 text-green-500" />
          )}
          {status === "FAILED" && <XCircle className="w-4 h-4 text-red-500" />}
          {(!status || status === "PENDING") && (
            <button
              onClick={handleRun}
              className="flex items-center gap-1 bg-green-50 hover:bg-green-100 text-green-600 px-2.5 py-1 rounded-md text-xs font-medium transition-colors border border-green-200"
            >
              <Play className="w-3 h-3 fill-current" />
              Run
            </button>
          )}
          <button className="text-gray-400 hover:text-gray-600 transition-colors p-1">
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4 relative z-10">
        {/* ── Prompt ──────────────────────────────────────────────────────── */}
        <div className="relative">
          <Handle
            type="target"
            position={Position.Left}
            id="prompt"
            style={{
              top: "12px",
              left: "-20px",
              background: "#f59e0b",
              border: "2px solid white",
              width: "12px",
              height: "12px",
            }}
          />
          <div className="flex items-center gap-1.5 mb-1.5">
            <div className="w-2 h-2 rounded-full bg-[#f59e0b]" />
            <div className="text-xs font-medium text-gray-700">Prompt *</div>
          </div>
          <textarea
            className="w-full bg-[#f8f9fa] border border-gray-100 rounded-lg px-3 py-2 text-xs text-gray-700 focus:outline-none focus:border-indigo-400 disabled:opacity-50 nodrag cursor-text resize-y min-h-[60px] max-h-[400px] placeholder-gray-400"
            placeholder="Enter your prompt..."
            value={(isConnected("prompt") ? (runInputs?.prompt as string) : (data.prompt as string)) || ""}
            onChange={(e) => updateField("prompt", e.target.value)}
            disabled={isConnected("prompt") || isRunning}
          />
        </div>

        {/* ── System Prompt ────────────────────────────────────────────────── */}
        <div className="relative">
          <Handle
            type="target"
            position={Position.Left}
            id="systemPrompt"
            style={{
              top: "12px",
              left: "-20px",
              background: "#e5e7eb",
              border: "2px solid white",
              width: "12px",
              height: "12px",
            }}
          />
          <div className="flex items-center gap-1.5 mb-1.5">
            <div className="w-2 h-2 rounded-full bg-[#e5e7eb]" />
            <div className="text-xs font-medium text-gray-700">
              System Prompt
            </div>
            <button className="ml-auto text-gray-400 hover:text-gray-600 transition-colors bg-gray-50 hover:bg-gray-100 rounded-md p-0.5 border border-dashed border-gray-200">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            className="w-full bg-[#f8f9fa] border border-gray-100 rounded-lg px-3 py-2 text-xs text-gray-700 focus:outline-none focus:border-indigo-400 disabled:opacity-50 nodrag cursor-text resize-y min-h-[60px] max-h-[400px] placeholder-gray-400"
            placeholder="You are a helpful assistant..."
            value={(data.systemPrompt as string) || ""}
            onChange={(e) => updateField("systemPrompt", e.target.value)}
            disabled={isConnected("systemPrompt") || isRunning}
          />
        </div>

        {/* ── Image (Vision) ───────────────────────────────────────────────── */}
        <div className="relative">
          <Handle
            type="target"
            position={Position.Left}
            id="image"
            style={{
              top: "16px",
              left: "-20px",
              background: "#3b82f6",
              border: "2px solid white",
              width: "12px",
              height: "12px",
            }}
          />
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#3b82f6]" />
              <div className="text-xs font-medium text-gray-700">
                Image (Vision)
              </div>
            </div>
            <div className="flex items-center gap-1">
              {!!data.imageUrl && (
                <button
                  onClick={() => updateField("imageUrl", "")}
                  className="text-gray-300 hover:text-red-400 transition-colors p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                onClick={() => imageInputRef.current?.click()}
                disabled={uploadingImage || isRunning || isConnected("image")}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 px-2 py-1 bg-gray-50 rounded-md border border-gray-100 transition-colors disabled:opacity-50"
              >
                {uploadingImage ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3" />
                )}
                {uploadingImage ? "Uploading…" : "Upload Image"}
              </button>
            </div>
          </div>
          
          {/* Display logic */}
          {(isConnected("image") && runInputs?.images && Array.isArray(runInputs.images) && runInputs.images.length > 0) ? (
            <div className="mt-2 flex flex-wrap gap-2 nodrag">
              {runInputs.images.map((img: string, idx: number) => (
                <div key={idx} className="w-14 h-14 bg-black rounded-md overflow-hidden flex items-center justify-center border border-gray-200 shadow-sm">
                  <img src={img} alt={`Vision input ${idx + 1}`} className="w-full h-full object-contain" />
                </div>
              ))}
            </div>
          ) : isConnected("image") ? (
            <div className="mt-1 text-[10px] text-gray-400 italic pl-1">
              Image connected (waiting for run...)
            </div>
          ) : data.imageUrl ? (
            <div className="mt-2 flex flex-wrap gap-2 nodrag">
              <div className="relative w-14 h-14 bg-black rounded-md overflow-hidden flex items-center justify-center border border-gray-200 shadow-sm">
                <img src={data.imageUrl as string} alt="Vision input" className="w-full h-full object-contain" />
              </div>
            </div>
          ) : (
            <div className="mt-1 text-[10px] text-gray-300 pl-4">
              Connect or upload an image file
            </div>
          )}
        </div>

        {/* ── Video ────────────────────────────────────────────────────────── */}
        <div className="relative">
          <Handle
            type="target"
            position={Position.Left}
            id="video"
            style={{
              top: "16px",
              left: "-20px",
              background: "#8b5cf6",
              border: "2px solid white",
              width: "12px",
              height: "12px",
            }}
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#8b5cf6]" />
              <div className="text-xs font-medium text-gray-700">Video</div>
            </div>
            <div className="flex items-center gap-1">
              {videoUrl && (
                <button
                  onClick={() => updateField("videoUrl", "")}
                  className="text-gray-300 hover:text-red-400 transition-colors p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                onClick={() => videoInputRef.current?.click()}
                disabled={uploadingVideo || isRunning}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 px-2 py-1 bg-gray-50 rounded-md border border-gray-100 transition-colors disabled:opacity-50"
              >
                {uploadingVideo ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Video className="w-3 h-3" />
                )}
                {uploadingVideo ? "Uploading…" : "Upload Video"}
              </button>
              <button className="text-gray-400 hover:text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-md p-0.5 border border-dashed border-gray-200">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {videoUrl && (
            <div className="mt-1.5 text-[10px] text-purple-500 truncate bg-purple-50 rounded px-2 py-1 border border-purple-100">
              ▶{" "}
              {videoUrl.startsWith("blob:")
                ? "Local video (preview)"
                : videoUrl.split("/").pop()}
            </div>
          )}
          {!videoUrl && (
            <div className="mt-1 text-[10px] text-gray-300 pl-4">
              Connect or upload a video file
            </div>
          )}
        </div>

        {/* ── Audio ────────────────────────────────────────────────────────── */}
        <div className="relative">
          <Handle
            type="target"
            position={Position.Left}
            id="audio"
            style={{
              top: "16px",
              left: "-20px",
              background: "#f97316",
              border: "2px solid white",
              width: "12px",
              height: "12px",
            }}
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#f97316]" />
              <div className="text-xs font-medium text-gray-700">Audio</div>
            </div>
            <div className="flex items-center gap-1">
              {audioUrl && (
                <button
                  onClick={() => updateField("audioUrl", "")}
                  className="text-gray-300 hover:text-red-400 transition-colors p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                onClick={() => audioInputRef.current?.click()}
                disabled={uploadingAudio || isRunning}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 px-2 py-1 bg-gray-50 rounded-md border border-gray-100 transition-colors disabled:opacity-50"
              >
                {uploadingAudio ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Music className="w-3 h-3" />
                )}
                {uploadingAudio ? "Uploading…" : "Upload Audio"}
              </button>
              <button className="text-gray-400 hover:text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-md p-0.5 border border-dashed border-gray-200">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {audioUrl && (
            <div className="mt-1.5 nodrag">
              <audio
                controls
                src={audioUrl}
                className="w-full h-8 mt-1"
                style={{ height: "28px" }}
              />
            </div>
          )}
          {!audioUrl && (
            <div className="mt-1 text-[10px] text-gray-300 pl-4">
              Connect or upload an audio file
            </div>
          )}
        </div>

        {/* ── Settings toggle ─────────────────────────────────────────────── */}
        <button
          onClick={() => setSettingsOpen(!settingsOpen)}
          className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700 w-full pt-1"
        >
          {settingsOpen ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
          Settings
        </button>
        {settingsOpen && (
          <div className="pt-2 pb-1 space-y-3">
            <div>
              <div className="text-[10px] font-medium text-gray-500 mb-1 pl-1">
                Model
              </div>
              <input
                type="text"
                className="w-full bg-[#f8f9fa] border border-gray-100 rounded-md px-2 py-1.5 text-xs text-gray-700 focus:outline-none focus:border-indigo-400 nodrag cursor-text"
                value={(data.model as string) || ""}
                onChange={(e) => updateField("model", e.target.value)}
                placeholder="e.g. gemini-3.1-pro-preview"
              />
            </div>
            <div className="text-[10px] text-gray-400 pl-1">
              Temperature, Max Tokens, Top P would go here.
            </div>
          </div>
        )}

        <div className="h-px bg-gray-100" />

        {/* ── Response / Output ────────────────────────────────────────────── */}
        <div className="relative pb-2">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-medium text-gray-700">Response</div>
            {isPending && (
              <span className="text-[10px] text-yellow-500 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Waiting…
              </span>
            )}
          </div>
          <div className="min-h-[80px] max-h-[500px] overflow-y-auto w-full flex items-start justify-center text-xs nodrag cursor-text rounded-lg bg-[#f8f9fa] border border-gray-100 p-3 resize-y">
            {isRunning ? (
              <div className="flex items-center gap-2 text-blue-500 font-medium w-full justify-center h-full">
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating…
              </div>
            ) : runOutput?.response ? (
              <div className="w-full text-left text-gray-700 prose prose-sm max-w-none">
                <Markdown>{String(runOutput.response)}</Markdown>
              </div>
            ) : status === "FAILED" ? (
              <span className="text-red-400 font-medium text-center w-full">
                Node failed — check history for error
              </span>
            ) : (
              <span className="text-gray-400 font-medium text-center w-full">
                No output yet
              </span>
            )}
          </div>
          <Handle
            type="source"
            position={Position.Right}
            id="response"
            style={{
              top: "50%",
              right: "-20px",
              background: "#3b82f6",
              border: "2px solid white",
              width: "12px",
              height: "12px",
            }}
          />
        </div>
      </div>
    </div>
  );
}
