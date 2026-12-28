export interface MedicineInfo {
  name: string;
  generic_name: string;
  brand_name: string;
  uses: string[];
  advantages: string[];
  side_effects: string[];
  warnings: string[];
  how_it_works: string;
  who_should_take: string;
  who_should_avoid: string;
  dosage: string;
  adult_dosage: string;
  child_dosage: string;
  elderly_dosage: string;
  food_timing: string;
  morning_afternoon_night: string;
  missed_dose: string;
  overdose: string;
  storage: string;
  pregnancy: string;
  breastfeeding: string;
  kidney_warning: string;
  liver_warning: string;
  heart_warning: string;
  alcohol_interaction: string;
  food_interaction: string;
  drug_interaction: string[];
  prescription_required: boolean;
  easy_explanation: string;
  hindi_explanation: string;
  gujarati_explanation?: string;
  important_precautions: string[];
  summary: string;
  disclaimer: string;
  extracted_text?: string;
  error?: string;
}

export interface DiseaseInfo {
  condition: string;
  description: string;
  precautions: string[];
  medicine_categories: string[];
  lifestyle_advice: string[];
  when_to_consult: string;
  emergency_signs: string[];
  home_remedies: string[];
  diet_recommendations: string[];
  disclaimer: string;
  error?: string;
}

export interface ComparisonMedicine {
  name: string;
  generic_name: string;
  uses: string[];
  side_effects: string[];
  food_timing: string;
  dosage: string;
  prescription_required: boolean;
  strength: string;
  how_it_works: string;
}

export interface ComparisonResult {
  medicine1: ComparisonMedicine;
  medicine2: ComparisonMedicine;
  comparison: {
    similarities: string[];
    differences: string[];
    which_is_better_for: string;
    recommendation: string;
  };
  disclaimer: string;
  error?: string;
}

export interface HistoryItem {
  name: string;
  timestamp: number;
}

export interface DrugInteraction {
  pair: [string, string];
  severity: "major" | "moderate" | "minor";
  description: string;
  advice: string;
}

export interface KidsDoseResult {
  medicine: string;
  safe_for_age: boolean;
  dose_per_kg: string;
  recommended_dose: string;
  frequency: string;
  max_daily_dose: string;
  form: string;
  warnings: string[];
  must_consult_doctor: boolean;
  age_group_notes: string;
  disclaimer: string;
  error?: string;
}

export interface InteractionResult {
  medicines: string[];
  interactions: DrugInteraction[];
  safe_combinations: string[];
  overall_safety: "safe" | "caution" | "dangerous";
  summary: string;
  disclaimer: string;
  error?: string;
}
