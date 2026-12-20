"use client";

import { useId, useState } from "react";
import { Plus, ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";

const fields = {
  conditions: {
    title: "Chronic conditions",
    label: "Condition",
    description: "Add each condition separately, such as asthma or hypertension.",
    color: "bg-teal-50 text-teal-800 border-teal-200",
  },
  allergies: {
    title: "Drug and substance allergies",
    label: "Allergy",
    description: "Add one allergy at a time. AI explanations can miss a reaction.",
    color: "bg-red-50 text-red-800 border-red-200",
  },
  current_medications: {
    title: "Current medications",
    label: "Medicine",
    description: "Enter the medicine and strength as written on the label.",
    color: "bg-sky-50 text-sky-800 border-sky-200",
  },
};

interface Props {
  field: keyof typeof fields;
  items: string[];
  onChange: (items: string[]) => void;
}

export function ProfileList({ field, items, onChange }: Props) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const { title, label, description, color } = fields[field];
  const value = draft.trim();
  const full = items.length >= 50;
  const duplicate = items.includes(value);
  function add() {
    if (!value || duplicate || full) return;
    onChange([...items, value]);
    setDraft("");
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-5 border-b border-slate-100">
        <CardTitle className="flex gap-2 items-center text-base">
          {field === "allergies" && <ShieldAlert className="text-red-600" size={20} />}
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <label htmlFor={id} className="sr-only">
            {label}
          </label>
          <input
            id={id}
            maxLength={100}
            disabled={full}
            value={draft}
            placeholder={label}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                add();
              }
            }}
            className="flex-1 min-w-0 min-h-11 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <Button
            type="button"
            variant="outline"
            disabled={!value || full || duplicate}
            onClick={add}
            aria-label={"Add " + label.toLowerCase()}
          >
            <Plus size={16} /> Add
          </Button>
        </div>
        <div aria-live="polite" className="flex flex-wrap gap-2 text-sm">
          {full && <p className="muted w-full">This list has reached the limit of 50 entries.</p>}
          {duplicate && <p className="muted w-full">Already in the list.</p>}
          {!items.length && <span className="muted">None reported</span>}
          {items.map((item, index) => (
            <span
              key={item + index}
              className={"inline-flex max-w-full items-center rounded-full ps-3 border " + color}
            >
              <span className="break-all">{item}</span>
              <button
                type="button"
                aria-label={"Remove " + item}
                className="p-3"
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              >
                <X size={16} />
              </button>
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
