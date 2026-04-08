import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../utils/api";
import { Document, Page, pdfjs } from "react-pdf";
import { motion } from "framer-motion";
import { FaArrowLeft, FaDownload, FaSpinner, FaTrash } from "react-icons/fa";

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

const BookViewer = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pdfUrl, setPdfUrl] = useState("");

  const fetchBook = useCallback(async () => {
    try {
      const response = await api.get(`/api/view/${id}`);
      setBook(response.data);

      // Fetch PDF
      const pdfResponse = await api.get(`/api/view/${id}/pdf`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([pdfResponse.data]));
      setPdfUrl(url);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load book");
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchBook();
  }, [fetchBook]);

  useEffect(() => {
    return () => {
      if (pdfUrl) window.URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const handleDownload = async () => {
    try {
      const response = await api.get(`/api/download/${id}`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${book.title}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error("Error downloading book:", err);
      alert("Failed to download book");
    }
  };

  const handleDelete = async () => {
    if (!book) return;
    const ok = window.confirm(
      `Delete "${book.title}"?\n\nThis will delete the generated files and remove it from recent books.`
    );
    if (!ok) return;

    try {
      await api.delete(`/api/books/${id}`);
      navigate("/");
    } catch (err) {
      console.error("Error deleting book:", err);
      alert(err.response?.data?.error || "Failed to delete book");
    }
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
  };

  const goToPrevPage = () => {
    setPageNumber((prev) => Math.max(prev - 1, 1));
  };

  const goToNextPage = () => {
    setPageNumber((prev) => Math.min(prev + 1, numPages));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <FaSpinner className="text-5xl animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">Loading book...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
          <button onClick={() => navigate("/")} className="btn-primary">
            <FaArrowLeft className="inline mr-2" />
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => navigate("/")}
            className="btn-secondary flex items-center space-x-2">
            <FaArrowLeft />
            <span>Back</span>
          </button>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleDelete}
              className="btn-secondary flex items-center space-x-2 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800">
              <FaTrash />
              <span>Delete</span>
            </button>
            <button
              onClick={handleDownload}
              className="btn-primary flex items-center space-x-2">
              <FaDownload />
              <span>Download PDF</span>
            </button>
          </div>
        </div>

        {book && (
          <div className="card p-6 mb-6">
            <h1 className="text-3xl font-bold text-gray-800 dark:text-white mb-2">
              {book.title}
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-2">
              {book.topic}
            </p>
            <div className="flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
              <span>{book.chapters} chapters</span>
              <span>•</span>
              <span>{new Date(book.created_at).toLocaleDateString()}</span>
              <span>•</span>
              <span className="capitalize">{book.template} template</span>
            </div>
          </div>
        )}
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="card p-6">
        <div className="flex items-center justify-center mb-4">
          <button
            onClick={goToPrevPage}
            disabled={pageNumber <= 1}
            className="btn-secondary mr-4 disabled:opacity-50 disabled:cursor-not-allowed">
            Previous
          </button>
          <span className="text-gray-600 dark:text-gray-400">
            Page {pageNumber} of {numPages || "..."}
          </span>
          <button
            onClick={goToNextPage}
            disabled={pageNumber >= (numPages || 1)}
            className="btn-secondary ml-4 disabled:opacity-50 disabled:cursor-not-allowed">
            Next
          </button>
        </div>

        <div className="flex justify-center bg-gray-100 dark:bg-gray-800 rounded-lg p-4">
          {pdfUrl && (
            <Document
              file={pdfUrl}
              onLoadSuccess={onDocumentLoadSuccess}
              loading={
                <div className="flex items-center justify-center p-8">
                  <FaSpinner className="animate-spin text-blue-600 text-2xl" />
                </div>
              }
              error={
                <div className="text-center p-8 text-red-600">
                  Failed to load PDF. Please try downloading it instead.
                </div>
              }>
              <Page
                pageNumber={pageNumber}
                renderTextLayer={true}
                renderAnnotationLayer={true}
                className="shadow-lg"
              />
            </Document>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default BookViewer;
