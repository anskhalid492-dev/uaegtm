"use client";
// The records currently ticked in a results table, for Habibi only (C-79): "add the selected records to
// my list" and "prepare these for export". Ids only, in memory, this tab only; never stored.
let current: string[] = [];
export const publishSelection = (refs: string[]) => {
  current = refs.slice(0, 500);
};
export const currentSelection = () => current;
