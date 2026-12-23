import { PLACEMENT_CAP_LPA } from '../constants.js';

// Is this CTC (text typed in a form, a number, or empty) at or above the cap?
// Empty or not-a-number means "no", the same as the server's isAboveCap.
export function isAtOrAboveCap(ctcLPA) {
  if (ctcLPA === '' || ctcLPA === null || ctcLPA === undefined) return false;
  const number = Number(ctcLPA);
  return !Number.isNaN(number) && number >= PLACEMENT_CAP_LPA;
}

// Should we stop and ask "are you sure?" before saving this stage change?
// Only when the drive is above the cap AND it is moving INTO "applied".
// If it is already "applied", changing other things needs no question.
export function needsCapConfirm(aboveCap, oldStage, newStage) {
  return aboveCap && newStage === 'applied' && oldStage !== 'applied';
}

// The words for the confirm dialog, in one place so every page says the same thing.
export function capConfirmText(company, ctcLPA) {
  // The server may ask after the package changed in another tab.
  const pay = isAtOrAboveCap(ctcLPA) ? `pays ${ctcLPA} LPA, which is` : 'is';
  return {
    title: `Apply to a drive at ${PLACEMENT_CAP_LPA} LPA or more?`,
    message:
      `${company} ${pay} at or above the ${PLACEMENT_CAP_LPA} LPA cap. ` +
      'If you get placed here, you will be barred from later drives. Move it to Applied anyway?',
    confirmLabel: 'Move to Applied',
  };
}
