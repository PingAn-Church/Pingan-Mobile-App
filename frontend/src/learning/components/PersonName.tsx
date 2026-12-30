import React, { useContext } from "react";
import { LanguageContext } from "../../context/LanguageContext";
import { formatUserName } from "../../utils/formatName";
import type { NameParts } from "@/types";

export default function PersonName({ parts, fallback }: { parts?: NameParts | null; fallback: string }) {
  const { language } = useContext(LanguageContext);
  return <>{formatUserName(parts, language) || fallback}</>;
}
