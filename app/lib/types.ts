export type DatasetId = "cc" | "alt" | "sc" | "pc";

export type Person = {
  id: string;
  datasetId: DatasetId;
  datasetLabel: string;
  color: string;

  name: string;
  birthDate: string;
  birthYear: number | null;
  birthDecade: number | null;
  birthplace: string;
  birthplaceProvince: string;
  birthplaceCity: string;
  coords: { lat: number; lng: number };

  position: string;
  currentPosition: string;
  previousPosition: string;
  provinceOfOffice: string;
  centralCommitteeMembership: string;
  tenureSince: string;
  gender: string;
  ethnicity: string;
  link: string;
};

export type Filters = {
  categories: Set<DatasetId>;
  nameQuery: string;
  provinceQuery: string;
  provincesSelected: Set<string>;
  decadeMin: number | null;
  decadeMax: number | null;
  clusters: boolean;
  heat: boolean;
};
