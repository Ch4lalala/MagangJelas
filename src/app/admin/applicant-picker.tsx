import { applicantText } from "@/lib/job-text";
import { Checkbox } from "./fields";

type Applicant = keyof typeof applicantText;

export const ApplicantPicker = ({
  defaultValue,
}: {
  defaultValue: Applicant[];
}) => (
  <fieldset className="flex flex-wrap gap-x-6">
    <legend className="sr-only">Terbuka untuk</legend>
    {Object.entries(applicantText).map(([value, label]) => (
      <Checkbox
        key={value}
        label={label}
        name="applicants"
        value={value}
        defaultChecked={defaultValue.includes(value as Applicant)}
      />
    ))}
  </fieldset>
);
