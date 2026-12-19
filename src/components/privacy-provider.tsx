"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

interface PrivacyContextValue {
  blurred: boolean;
  toggleBlur: () => void;
}

const PrivacyContext = createContext<PrivacyContextValue>({
  blurred: false,
  toggleBlur: () => {},
});

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [blurred, setBlurred] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.privacy = blurred ? "on" : "off";
  }, [blurred]);

  const toggleBlur = () => setBlurred((prev) => !prev);

  return (
    <PrivacyContext.Provider value={{ blurred, toggleBlur }}>
      {children}
    </PrivacyContext.Provider>
  );
}

export function usePrivacy() {
  return useContext(PrivacyContext);
}
