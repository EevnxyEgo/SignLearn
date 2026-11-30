import { useCallback, useEffect, useRef, useState } from "react";

export function useSpeechRecognition({ lang = "id-ID", onResult } = {}) {
  const recognitionRef = useRef(null);
  const onResultRef = useRef(onResult);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  const hasApi =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const secure = typeof window !== "undefined" && window.isSecureContext;
  const supported = hasApi && secure;
  const unavailableReason = !hasApi
    ? "Input suara belum didukung peramban ini. Kamu tetap bisa mengetik."
    : !secure
      ? "Input suara hanya tersedia melalui HTTPS atau localhost. Kamu tetap bisa mengetik."
      : "";

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const cancel = useCallback(() => {
    recognitionRef.current?.abort();
  }, []);

  const start = useCallback(() => {
    if (!supported || recognitionRef.current) return;

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new Recognition();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interimText += result[0].transcript;
      }
      setInterim(interimText);
      if (finalText.trim()) onResultRef.current?.(finalText.trim());
    };

    recognition.onerror = (event) => {
      const messages = {
        "not-allowed": "Izin mikrofon ditolak. Aktifkan lewat setelan peramban, lalu coba lagi.",
        "service-not-allowed":
          "Izin mikrofon ditolak. Aktifkan lewat setelan peramban, lalu coba lagi.",
        "no-speech": "Tidak ada suara yang terdengar. Coba bicara sedikit lebih dekat ke mikrofon.",
        "audio-capture": "Mikrofon tidak ditemukan. Pastikan perangkatnya tersambung.",
        network: "Pengenalan suara butuh koneksi internet.",
      };
      if (event.error !== "aborted") {
        setError(messages[event.error] ?? "Suara gagal dikenali. Coba ketik saja.");
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
      setInterim("");
    };

    recognitionRef.current = recognition;
    setError("");
    setInterim("");
    setListening(true);

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setError("Mikrofon belum dapat dimulai. Coba lagi atau ketik saja.");
    }
  }, [lang, supported]);

  useEffect(
    () => () => {
      const recognition = recognitionRef.current;
      if (!recognition) return;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
      recognitionRef.current = null;
    },
    [],
  );

  return {
    supported,
    unavailableReason,
    listening,
    interim,
    error,
    start,
    stop,
    cancel,
    clearError: useCallback(() => setError(""), []),
  };
}
