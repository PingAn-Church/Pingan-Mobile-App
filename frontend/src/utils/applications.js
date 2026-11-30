import i18n from "../../i18n";

/**
 * Form application types and statuses, as the backend names them
 * (FormApplicationType / FormApplicationStatus). The server stores and returns
 * the name; the label is looked up here so each reader sees their own language.
 */
export const APPLICATION_TYPES = [
  { value: "VENUE_USE", labelKey: "venueUse" },
  { value: "MEMBERSHIP", labelKey: "membership" },
  { value: "COOPERATION", labelKey: "cooperationNego" },
  { value: "PRE_MARRIAGE_COUNSELLING", labelKey: "preMarriageCounselling" },
  { value: "PRE_MARRIAGE_APPLICATION", labelKey: "preMarriageApplication" },
  { value: "COUNSELLING_APPOINTMENT", labelKey: "counsellingAppt" },
  { value: "FUNERAL", labelKey: "funeralApplication" },
  { value: "GENERAL_ENQUIRY", labelKey: "generalEnquiry" },
  { value: "SERVING", labelKey: "servingSignup" },
];

/**
 * A type the server could not map (text typed by a build whose label it does not
 * know) comes back as that text, so it is shown as it was written.
 */
export const applicationTypeLabel = (value) => {
  const known = APPLICATION_TYPES.find((type) => type.value === value);
  return known ? i18n.t(known.labelKey) : value || "";
};

export const APPLICATION_STATUSES = [
  { value: "PENDING", labelKey: "applicationStatusPending", color: "#B54708", background: "#FEF0C7" },
  { value: "IN_PROGRESS", labelKey: "applicationStatusInProgress", color: "#175CD3", background: "#D1E9FF" },
  { value: "COMPLETED", labelKey: "applicationStatusCompleted", color: "#067647", background: "#D1FADF" },
  { value: "DECLINED", labelKey: "applicationStatusDeclined", color: "#475467", background: "#EAECF0" },
];

/** Falls back to PENDING, which is also how the server reads a missing status. */
export const applicationStatus = (value) =>
  APPLICATION_STATUSES.find((status) => status.value === value) || APPLICATION_STATUSES[0];
