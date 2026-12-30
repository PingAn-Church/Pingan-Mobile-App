import React, { useContext } from "react";
import { Text, TextInput } from "react-native";
import i18n from "../../i18n";
import { LanguageContext } from "../context/LanguageContext";
import { isChineseLocale } from "../utils/formatName";

export default function NameFields({
  firstName, setFirstName, lastName, setLastName, inputStyle, labelStyle,
}) {
  const { language } = useContext(LanguageContext);
  const given = { key: "firstName", value: firstName, onChangeText: setFirstName, autoComplete: "given-name" };
  const family = { key: "lastName", value: lastName, onChangeText: setLastName, autoComplete: "family-name" };
  const fields = isChineseLocale(language) ? [family, given] : [given, family];

  return fields.map(({ key, ...input }) => {
    const label = i18n.t(key);
    return (
      <React.Fragment key={key}>
        {labelStyle && <Text style={labelStyle}>{label}</Text>}
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholder={labelStyle ? undefined : label}
          style={inputStyle}
          autoCapitalize="words"
        />
      </React.Fragment>
    );
  });
}
