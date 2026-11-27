import type { Civilian, Point2 } from '../../npc/Civilian';
import {
  getDeclinedVoterRoute,
  getEntranceRouteTo,
  getEntryHelpSpot,
  getMarker,
  getPriorityRoute,
  getPriorityWaitingPose,
  getTurnAwayRoute,
} from '../../world/markers';
import type { ScenarioContext, ScenarioDefinition, ScenarioId, ScenarioInstance } from './scenarioTypes';

/**
 * The cases themselves. Each one says who it can happen to, what the player sees, what the one helpful
 * response is, and what happens to the voter afterwards. They share no state and none of them lets the
 * player operate equipment or act as an official: the officials decide, the player only helps a fellow voter.
 *
 * Whenever the player does nothing the case still finishes by itself, so nobody is left stranded.
 */

/** A voter still walking in from the road who has not been given a place in the line. */
function isNewArrival(civ: Civilian, ctx: ScenarioContext): boolean {
  return civ.state === 'arriving' && civ.z > 11.5 && ctx.queue.reservedSlotOf(civ.id) < 0 && !ctx.queue.isClosed;
}

/** The way out for someone who is still on the road or just inside the gate. */
function routeOut(civ: Civilian): readonly Point2[] {
  return civ.z > 15.2 ? [{ x: civ.x, z: 26 }] : getTurnAwayRoute();
}

/** Sends a held-back arrival on to the back of the line, letting the population director take over again. */
function resumeArrival(civ: Civilian, ctx: ScenarioContext): void {
  const approach = ctx.queue.approachPoint();
  civ.walkTo({ ...approach, yaw: Math.PI }, 'arriving', getEntranceRouteTo(civ, approach));
}

function stopAtEntrySpot(civ: Civilian): Point2 {
  const spot = getEntryHelpSpot();
  civ.walkTo(spot, 'arriving', getEntranceRouteTo(civ, spot));
  return spot;
}

const wrongPollingUnit: ScenarioDefinition = {
  id: 'wrong_polling_unit',
  category: 'PROCEDURAL_GUIDANCE',
  keys: {
    speaker: 'scenario.wrong_polling_unit.speaker',
    situation: 'scenario.wrong_polling_unit.situation',
    ask: 'scenario.wrong_polling_unit.ask',
    help: 'scenario.wrong_polling_unit.help',
    result: 'scenario.wrong_polling_unit.result',
  },
  eligible: isNewArrival,
  begin: (civ) => stopAtEntrySpot(civ!),
  resolve(inst, ctx, helped) {
    inst.step = 'pause';
    inst.timer = helped ? 1.8 * ctx.responseDelay() : 0.8;
    if (!helped) ctx.notice('scenario.wrong_polling_unit.notice');
  },
  tick(inst, ctx, dt) {
    const civ = inst.civ!;
    if (inst.step === 'pause') {
      inst.timer -= dt;
      if (inst.timer > 0) return false;
      civ.leave(routeOut(civ));
      inst.step = 'leaving';
      return false;
    }
    return ctx.isGone(civ);
  },
  cleanup() {},
};

const queueSignageConfusion: ScenarioDefinition = {
  id: 'queue_signage_confusion',
  category: 'PROCEDURAL_GUIDANCE',
  keys: {
    speaker: 'scenario.queue_signage_confusion.speaker',
    situation: 'scenario.queue_signage_confusion.situation',
    ask: 'scenario.queue_signage_confusion.ask',
    help: 'scenario.queue_signage_confusion.help',
    result: 'scenario.queue_signage_confusion.result',
  },
  eligible: isNewArrival,
  begin: (civ) => stopAtEntrySpot(civ!),
  resolve(inst, ctx, helped) {
    const civ = inst.civ!;
    if (!helped) {
      // They work it out for themselves and go to the back of the line.
      ctx.notice('scenario.queue_signage_confusion.notice');
      resumeArrival(civ, ctx);
      inst.step = 'handoff';
      return;
    }
    const board = getMarker('info_board_point')?.position ?? { x: -3.5, z: 12.6 };
    civ.walkTo({ x: board.x + 0.9, z: board.z - 0.6, yaw: Math.PI * 0.5 }, 'arriving');
    inst.step = 'to_board';
    inst.timer = 0;
  },
  tick(inst, ctx, dt) {
    const civ = inst.civ!;
    if (inst.step === 'handoff') return true;
    if (inst.step === 'to_board') {
      if (civ.isMoving) return false;
      inst.step = 'reading';
      inst.timer = 2.2 * ctx.responseDelay();
      return false;
    }
    inst.timer -= dt;
    if (inst.timer > 0) return false;
    resumeArrival(civ, ctx);
    return true;
  },
  cleanup() {},
};

const priorityAssistance: ScenarioDefinition = {
  id: 'priority_assistance',
  category: 'ACCESSIBILITY',
  keys: {
    speaker: 'scenario.priority_assistance.speaker',
    situation: 'scenario.priority_assistance.situation',
    ask: 'scenario.priority_assistance.ask',
    help: 'scenario.priority_assistance.help',
    result: 'scenario.priority_assistance.result',
  },
  eligible: isNewArrival,
  begin(civ) {
    civ!.carrying = 'cane';
    return stopAtEntrySpot(civ!);
  },
  resolve(inst, ctx, helped) {
    const civ = inst.civ!;
    if (!helped) {
      // Nobody pointed the way: they simply join the back of the line like everyone else.
      ctx.notice('scenario.priority_assistance.notice');
      resumeArrival(civ, ctx);
      inst.step = 'handoff';
      return;
    }
    const wait = getPriorityWaitingPose();
    civ.walkTo(wait, 'arriving', getPriorityRoute());
    inst.step = 'to_priority';
    inst.timer = 0;
  },
  tick(inst, ctx, dt) {
    const civ = inst.civ!;
    if (inst.step === 'handoff') return true;
    if (inst.step === 'to_priority') {
      if (civ.isMoving) return false;
      inst.step = 'wait_desk';
      inst.timer = 0;
    }
    // The official sees them as soon as the accreditation desk is free (never waiting more than a few seconds).
    inst.timer += dt;
    if (ctx.queue.isStationAvailable('accreditation', civ.id) || inst.timer > 12) {
      ctx.queue.startJourney(civ);
      return true;
    }
    return false;
  },
  cleanup() {},
};

const fingerprintFallback: ScenarioDefinition = {
  id: 'fingerprint_fallback',
  category: 'ACCREDITATION_EXCEPTION',
  keys: {
    speaker: 'scenario.fingerprint_fallback.speaker',
    situation: 'scenario.fingerprint_fallback.situation',
    ask: 'scenario.fingerprint_fallback.ask',
    help: 'scenario.fingerprint_fallback.help',
    result: 'scenario.fingerprint_fallback.result',
  },
  eligible: (civ) => civ.state === 'being_accredited',
  begin(civ, ctx) {
    // Held at the desk (their accreditation timer stops, so they carry on where they left off).
    civ!.hold(ctx.tuning.cases.fingerprint_fallback.waitSeconds + 8, 'fingerprint');
    return { x: civ!.x, z: civ!.z };
  },
  resolve(inst, ctx, helped) {
    // The official carries on with the other way of verifying; being reassured just settles the voter.
    inst.step = 'fallback';
    inst.timer = helped ? 2.2 * ctx.responseDelay() : 1.2;
  },
  tick(inst, ctx, dt) {
    const civ = inst.civ!;
    if (inst.step === 'fallback') {
      inst.timer -= dt;
      if (inst.timer > 0) return false;
      // The fallback is not a guaranteed pass: sometimes the official still cannot verify the voter.
      if (ctx.random() < ctx.tuning.fallbackFailureProbability) {
        ctx.notice('scenario.fingerprint_fallback.noticeDeclined');
        civ.sendHome(getDeclinedVoterRoute());
        inst.step = 'leaving';
        return false;
      }
      ctx.notice('scenario.fingerprint_fallback.noticeVerified');
      civ.releaseHold();
      return true;
    }
    return ctx.isGone(civ);
  },
  cleanup(inst) {
    inst.civ?.releaseHold();
  },
};

const spoiledBallot: ScenarioDefinition = {
  id: 'spoiled_ballot',
  category: 'BALLOT_EXCEPTION',
  keys: {
    speaker: 'scenario.spoiled_ballot.speaker',
    situation: 'scenario.spoiled_ballot.situation',
    ask: 'scenario.spoiled_ballot.ask',
    help: 'scenario.spoiled_ballot.help',
    result: 'scenario.spoiled_ballot.result',
  },
  eligible: (civ) => civ.state === 'walking_to_ballot_box' && civ.hasBallot,
  begin(civ, ctx) {
    ctx.queue.releaseStation('ballot_deposit', civ!.id); // somebody else may use the box meanwhile
    civ!.stopMoving();
    civ!.hold(ctx.tuning.cases.spoiled_ballot.waitSeconds + 8, 'spoiled');
    return { x: civ!.x, z: civ!.z };
  },
  resolve(inst, ctx, helped) {
    inst.step = 'to_desk';
    inst.timer = 0;
    if (!helped) ctx.notice('scenario.spoiled_ballot.notice');
  },
  tick(inst, ctx, dt) {
    const civ = inst.civ!;
    // They go back to the ballot desk. The official takes the spoiled paper and issues a replacement,
    // and from there the voter is on the ordinary journey again (booth, then ballot box).
    inst.timer += dt;
    if (ctx.queue.isStationAvailable('ballot_collection', civ.id) || inst.timer > 8) {
      civ.releaseHold();
      civ.hasBallot = false;
      civ.collectBonusSeconds = 2.5;
      ctx.queue.claimStation('ballot_collection', civ.id);
      civ.walkTo(ctx.stations.ballotCollection, 'accredited', [
        { x: ctx.stations.boothWaitingPoint.x, z: ctx.stations.boothWaitingPoint.z },
      ]);
      return true;
    }
    return false;
  },
  cleanup(inst) {
    inst.civ?.releaseHold();
  },
};

const phoneInCubicle: ScenarioDefinition = {
  id: 'phone_in_cubicle',
  category: 'PROCEDURAL_GUIDANCE',
  keys: {
    speaker: 'scenario.phone_in_cubicle.speaker',
    situation: 'scenario.phone_in_cubicle.situation',
    ask: 'scenario.phone_in_cubicle.ask',
    help: 'scenario.phone_in_cubicle.help',
    result: 'scenario.phone_in_cubicle.result',
  },
  eligible: (civ) => civ.state === 'walking_to_voting_area' && civ.hasBallot,
  begin(civ, ctx) {
    civ!.carrying = 'phone';
    ctx.queue.releaseStation('voting_booth', civ!.id);
    civ!.stopMoving();
    civ!.hold(ctx.tuning.cases.phone_in_cubicle.waitSeconds + 8, 'phone');
    return { x: civ!.x, z: civ!.z };
  },
  resolve(inst, ctx, helped) {
    inst.step = 'away';
    inst.timer = helped ? 1.6 * ctx.responseDelay() : 0.8;
    if (!helped) ctx.notice('scenario.phone_in_cubicle.notice');
  },
  tick(inst, _ctx, dt) {
    inst.timer -= dt;
    if (inst.timer > 0) return false;
    // The phone goes away and the voter carries on to the booth. Nothing is taken from them.
    inst.civ!.carrying = null;
    inst.civ!.releaseHold();
    return true;
  },
  cleanup(inst) {
    if (inst.civ) {
      inst.civ.carrying = inst.civ.carrying === 'phone' ? null : inst.civ.carrying;
      inst.civ.releaseHold();
    }
  },
};

/** Equipment trouble: accreditation and the line pause for a short while, then resume. The player does not repair anything. */
const bvasMalfunction: ScenarioDefinition = {
  id: 'bvas_malfunction',
  category: 'ACCREDITATION_EXCEPTION',
  begin(_civ, ctx) {
    ctx.queue.setProgressHeld(true);
    const seconds = ctx.tuning.cases.bvas_malfunction.waitSeconds + 6;
    for (const c of ctx.population.civilians) {
      // A voter already in another case keeps that case's hold (it releases them itself).
      if (!c.exception && (c.state === 'being_accredited' || c.state === 'at_accreditation')) c.hold(seconds, 'bvas');
    }
    ctx.notice('scenario.bvas_malfunction.noticeStart');
    return { x: ctx.stations.accreditation.x, z: ctx.stations.accreditation.z };
  },
  resolve(inst) {
    inst.step = 'replace';
    inst.timer = 0.5;
  },
  tick(inst, ctx, dt) {
    inst.timer -= dt;
    if (inst.timer > 0) return false;
    bvasMalfunction.cleanup(inst, ctx);
    ctx.notice('scenario.bvas_malfunction.noticeEnd');
    return true;
  },
  cleanup(_inst, ctx) {
    ctx.queue.setProgressHeld(false);
    for (const c of ctx.population.civilians) if (c.heldFor === 'bvas') c.releaseHold();
  },
};

/** The line closes: voters already in it may finish, nobody new is added. A state, not a voter; debug-started for now. */
const queueCutoff: ScenarioDefinition = {
  id: 'queue_cutoff',
  category: 'QUEUE_EXCEPTION',
  begin(_civ, ctx) {
    ctx.queue.closeQueue();
    ctx.notice('scenario.queue_cutoff.notice');
    return null;
  },
  resolve() {},
  tick: () => true,
  cleanup(_inst, ctx) {
    ctx.queue.reopenQueue();
  },
};

export const SCENARIO_DEFINITIONS: Readonly<Record<ScenarioId, ScenarioDefinition>> = {
  wrong_polling_unit: wrongPollingUnit,
  queue_signage_confusion: queueSignageConfusion,
  priority_assistance: priorityAssistance,
  fingerprint_fallback: fingerprintFallback,
  spoiled_ballot: spoiledBallot,
  phone_in_cubicle: phoneInCubicle,
  bvas_malfunction: bvasMalfunction,
  queue_cutoff: queueCutoff,
};

export type { ScenarioInstance };
