export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export const BLOOD_GROUPS: BloodGroup[] = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

export interface BloodCompatibilityInfo {
  group: BloodGroup;
  canReceiveFrom: BloodGroup[];
  canDonateTo: BloodGroup[];
  badge?: string;
  clinicalSummary: string;
}

/**
 * Red Blood Cell (RBC) compatibility rules for emergency matching.
 * Final compatibility must always be confirmed by hospital cross-matching.
 */
export const BLOOD_COMPATIBILITY: Record<BloodGroup, BloodCompatibilityInfo> = {
  'O-': {
    group: 'O-',
    canReceiveFrom: ['O-'],
    canDonateTo: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    badge: 'Universal RBC Donor',
    clinicalSummary:
      'O- red blood cells can be transfused to any blood group in urgent emergencies, while O- patients can only receive O- RBCs.',
  },
  'O+': {
    group: 'O+',
    canReceiveFrom: ['O-', 'O+'],
    canDonateTo: ['O+', 'A+', 'B+', 'AB+'],
    badge: 'High Demand Group',
    clinicalSummary:
      'O+ is one of the most frequently needed groups in Karachi trauma and surgical wards; compatible with all Rh-positive recipients.',
  },
  'A-': {
    group: 'A-',
    canReceiveFrom: ['O-', 'A-'],
    canDonateTo: ['A-', 'A+', 'AB-', 'AB+'],
    clinicalSummary:
      'A- donors can support A-, A+, AB-, and AB+ patients. A- patients require O- or A- red cells.',
  },
  'A+': {
    group: 'A+',
    canReceiveFrom: ['O-', 'O+', 'A-', 'A+'],
    canDonateTo: ['A+', 'AB+'],
    clinicalSummary:
      'A+ patients can safely match with O-, O+, A-, or A+ red cell donors after hospital screening.',
  },
  'B-': {
    group: 'B-',
    canReceiveFrom: ['O-', 'B-'],
    canDonateTo: ['B-', 'B+', 'AB-', 'AB+'],
    clinicalSummary:
      'B- is less common and vital for B- and AB- patients; B- donors can donate red cells to B-, B+, AB-, and AB+.',
  },
  'B+': {
    group: 'B+',
    canReceiveFrom: ['O-', 'O+', 'B-', 'B+'],
    canDonateTo: ['B+', 'AB+'],
    badge: 'Common in Pakistan',
    clinicalSummary:
      'B+ is widely represented across Karachi; B+ patients can receive O-, O+, B-, or B+ red blood cells.',
  },
  'AB-': {
    group: 'AB-',
    canReceiveFrom: ['O-', 'A-', 'B-', 'AB-'],
    canDonateTo: ['AB-', 'AB+'],
    badge: 'Rare Group',
    clinicalSummary:
      'AB- patients can receive any Rh-negative red cells (O-, A-, B-, AB-), while AB- red cells help AB- and AB+ patients.',
  },
  'AB+': {
    group: 'AB+',
    canReceiveFrom: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    canDonateTo: ['AB+'],
    badge: 'Universal RBC Recipient',
    clinicalSummary:
      'AB+ patients can receive red blood cells from all eight blood groups; AB+ red cells match AB+ recipients.',
  },
};

export const KARACHI_AREAS = [
  'Clifton',
  'DHA (Defence)',
  'Gulshan-e-Iqbal',
  'Gulistan-e-Johar',
  'North Nazimabad',
  'Nazimabad',
  'PECHS',
  'Bahadurabad',
  'Saddar',
  'Tariq Road',
  'FB Area (Federal B Area)',
  'Korangi',
  'Malir',
  'Shah Faisal Colony',
  'Landhi',
  'Lyari',
  'Orangi Town',
  'Scheme 33',
] as const;

export const KARACHI_SAMPLE_HOSPITALS = [
  'Aga Khan University Hospital (Stadium Road)',
  'Jinnah Postgraduate Medical Centre (JPMC)',
  'Dr. Ruth K. M. Pfau Civil Hospital Karachi',
  'Liaquat National Hospital (Stadium Road)',
  'Indus Hospital (Korangi)',
  'SIUT — Sindh Institute of Urology and Transplantation',
  'Ziauddin Hospital (Clifton / North Nazimabad)',
  'South City Hospital (Clifton)',
  'Patel Hospital (Gulshan-e-Iqbal)',
  'Tabba Heart Institute (FB Area)',
] as const;
