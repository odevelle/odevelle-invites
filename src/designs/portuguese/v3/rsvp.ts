import type { RsvpFormClasses } from "../../shared/rsvp/parts";

/*
 * The shared RSVP form as Portuguese stationery: ivory fields with fine cobalt rules,
 * italic Didone labels, square-shouldered choices, an understated outlined button.
 * Styles live in theme.css ("rsvp form"); behaviour and wording are the shared form's.
 */
export const rsvpClasses: Partial<RsvpFormClasses> = {
  form: "pt3-form",
  field: "pt3-form__field",
  label: "pt3-form__label",
  hint: "pt3-form__hint",
  input: "pt3-form__input",
  textarea: "pt3-form__input pt3-form__textarea",
  select: "pt3-form__input pt3-form__select",
  group: "pt3-form__group",
  legend: "pt3-form__label pt3-form__legend",
  choices: "pt3-form__choices",
  choice: "pt3-form__choice",
  choiceInput: "pt3-form__choice-input",
  error: "pt3-form__error",
  alert: "pt3-form__alert",
  privacy: "pt3-form__privacy",
  submit: "pt3-form__submit",
  status: "pt3-form__status",
  statusTitle: "pt3-form__status-title",
  again: "pt3-form__again",
};
