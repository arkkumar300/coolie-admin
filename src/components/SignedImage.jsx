import React, { useEffect, useState } from "react";
import api from "../api";

// Cache to avoid re-fetching signed URLs within the same session
const signedUrlCache = new Map();

/**
 * Reusable SignedImage component.
 * 
 * Handles:
 *  - Full URLs (https://...) → renders as-is
 *  - GCP storage bucket paths (images/abc.webp or /images/abc.webp) → fetches signed URL
 *  - Placeholder fallback while loading or on error
 */
const SignedImage = ({ src, alt = "Image", className = "", style = {}, ...rest }) => {
  const [url, setUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;

    const resolveUrl = async () => {
      if (!src) {
        setUrl(null);
        return;
      }
      const trimmed = String(src).trim();
      console.log("rrr::")
      // ─── 1. Already a public URL → render directly ───
      if (
        !trimmed.startsWith("http://storage.googleapis.com/") &&
        !trimmed.startsWith("https://storage.googleapis.com/")
      ) {
        setUrl(trimmed);
        return;
      }      console.log("aaa::")
      // ─── 2. Check cache ───
      if (signedUrlCache.has(trimmed)) {
        setUrl(signedUrlCache.get(trimmed));
        return;
      }
      console.log("jjj::")
      // ─── 3. Fetch signed URL for GCP storage path ───
      setLoading(true);
      setError(false);
      try {
        const cleanPath = trimmed.replace(
            /^https?:\/\/storage\.googleapis\.com\/coolie_bucket\//,
            ""
          ).replace(/^\/+/, "");    
              console.log("cleanPath::",cleanPath)
        const res = await api.post(`/upload/signed-read?path=${cleanPath}`);
        const signed = res?.data?.data?.url;
        if (!signed) throw new Error("No signed URL returned");
        signedUrlCache.set(trimmed, signed);
        if (!cancelled) setUrl(signed);
      } catch (err) {
        console.error("SignedImage fetch failed:", trimmed, err?.message);
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    resolveUrl();
    return () => { cancelled = true; };
  }, [src]);

  // ─── Loading state ───
  if (loading) {
    return (
      <div
        className={`bg-gray-100 animate-pulse flex items-center justify-center ${className}`}
        style={style}
        {...rest}
      >
        <span className="text-gray-400 text-xs">…</span>
      </div>
    );
  }

  // ─── Error / empty state ───
  if (error || !url) {
    return (
      <div
        className={`bg-gray-100 flex items-center justify-center ${className}`}
        style={style}
        {...rest}
      >
        <span className="text-gray-400 text-xs">No image</span>
      </div>
    );
  }

  // ─── Success ───
  return (
    <img
      src={url}
      alt={alt}
      className={className}
      style={style}
      onError={(e) => {
        setError(true);
        if (e?.target) e.target.style.display = "none";
      }}
      {...rest}
    />
  );
};

export default SignedImage;