import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../utils/api";
import {
  FaBold,
  FaItalic,
  FaUnderline,
  FaAlignLeft,
  FaAlignCenter,
  FaAlignRight,
} from "react-icons/fa";

const Editor = () => {
  const [title, setTitle] = useState("");
  const [fontSize, setFontSize] = useState("medium");
  const [fontColor, setFontColor] = useState("#ffffff");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editorRef = useRef(null);
  const navigate = useNavigate();

  const applyCommand = (command, value = null) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, value);
  };

  const handleSave = async () => {
    setError("");
    if (!title.trim()) {
      setError("Please enter a title.");
      return;
    }
    if (!editorRef.current || !editorRef.current.innerHTML.trim()) {
      setError("Please write some content in the editor.");
      return;
    }
    setSaving(true);
    try {
      const contentHtml = editorRef.current.innerHTML;
      const res = await api.post("/api/manual/create", {
        title,
        content_html: contentHtml,
      });
      navigate(`/book/${res.data.id}`);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to save eBook");
      setSaving(false);
    }
  };

  const handleFontSizeChange = (value) => {
    setFontSize(value);
    const sizeMap = {
      small: 2,
      medium: 3,
      large: 4,
    };
    applyCommand("fontSize", sizeMap[value] || 3);
  };

  const handleColorChange = (e) => {
    const value = e.target.value;
    setFontColor(value);
    applyCommand("foreColor", value);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800 dark:text-white mb-2">
          Create Your Own eBook
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Use the editor below to write your own content and export it as a
          styled PDF, just like the AI-generated eBooks.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Title
          </label>
          <input
            type="text"
            className="input-field"
            placeholder="Enter eBook title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 py-2 px-3 rounded-lg bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
          <span className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Formatting
          </span>
          <div className="h-6 w-px bg-gray-300 dark:bg-gray-600" />
          <button
            type="button"
            onClick={() => applyCommand("formatBlock", "<p>")}
            className="text-sm px-2 py-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            P
          </button>
          <button
            type="button"
            onClick={() => applyCommand("formatBlock", "<h2>")}
            className="text-sm px-2 py-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            H2
          </button>
          <button
            type="button"
            onClick={() => applyCommand("formatBlock", "<h3>")}
            className="text-sm px-2 py-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            H3
          </button>

          <div className="h-6 w-px bg-gray-300 dark:bg-gray-600" />

          <button
            type="button"
            onClick={() => applyCommand("bold")}
            className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            <FaBold />
          </button>
          <button
            type="button"
            onClick={() => applyCommand("italic")}
            className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            <FaItalic />
          </button>
          <button
            type="button"
            onClick={() => applyCommand("underline")}
            className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            <FaUnderline />
          </button>

          <div className="h-6 w-px bg-gray-300 dark:bg-gray-600" />

          <button
            type="button"
            onClick={() => applyCommand("justifyLeft")}
            className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            <FaAlignLeft />
          </button>
          <button
            type="button"
            onClick={() => applyCommand("justifyCenter")}
            className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            <FaAlignCenter />
          </button>
          <button
            type="button"
            onClick={() => applyCommand("justifyRight")}
            className="p-2 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200">
            <FaAlignRight />
          </button>

          <div className="h-6 w-px bg-gray-300 dark:bg-gray-600" />

          <label className="text-xs text-gray-600 dark:text-gray-300 mr-1">
            Size
          </label>
          <select
            value={fontSize}
            onChange={(e) => handleFontSizeChange(e.target.value)}
            className="text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-2 py-1">
            <option value="small">Small</option>
            <option value="medium">Medium</option>
            <option value="large">Large</option>
          </select>

          <label className="text-xs text-gray-600 dark:text-gray-300 ml-3 mr-1">
            Color
          </label>
          <input
            type="color"
            value={fontColor}
            onChange={handleColorChange}
            className="w-8 h-6 p-0 border border-gray-300 dark:border-gray-600 rounded cursor-pointer bg-transparent"
          />
        </div>

        {/* Editor */}
        <div className="mt-2">
          <div
            ref={editorRef}
            contentEditable
            className="min-h-[300px] max-h-[600px] overflow-y-auto p-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 prose prose-invert"
            suppressContentEditableWarning={true}>
            <p>Start writing your eBook here...</p>
          </div>
        </div>

        {error && (
          <div className="bg-red-100 dark:bg-red-900 border border-red-400 text-red-700 dark:text-red-300 px-4 py-3 rounded">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="btn-primary px-6">
            {saving ? "Saving..." : "Save & Generate PDF"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default Editor;


