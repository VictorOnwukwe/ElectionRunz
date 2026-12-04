import { SoundEffects } from '../audio/SoundEffects';
import { AtmosphereAudio } from '../audio/AtmosphereAudio';
import { CameraRig } from '../camera/CameraRig';
import { DebugOverlay } from '../debug/DebugOverlay';
import { NpcTagView, type NpcTagAnchor } from '../debug/NpcTagView';
import { InputManager } from '../input/InputManager';
import { KeyboardInputSource } from '../input/KeyboardInputSource';
import { AssetLoader } from '../assets/AssetLoader';
import { ActStateMachine } from '../election/ActStateMachine';
import { DevScene } from '../world/DevScene';
import { PlayerCharacter } from '../player/PlayerCharacter';
import { PlayerController } from '../player/PlayerController';
import { PointerControlsSource } from '../input/PointerControlsSource';
import { QueueSystem } from '../election/queue/QueueSystem';
import { QueueView } from '../npc/QueueView';
import { PollingPopulationDirector } from '../npc/PollingPopulationDirector';
import { ChatterSystem, type ChatterMood } from '../npc/ChatterSystem';
import type { CrowdMoodSample } from '../election/mood/crowdMoodTypes';
import { DELAY_CHATTER, type ChatterItem } from '../npc/chatterData';
import type { ObservationWorld, ObservedHelpRequest } from '../election/observation/observationTypes';
import { AssistanceView } from '../npc/AssistanceView';
import { CrowdMood } from '../election/mood/CrowdMood';
import { ObservationSystem } from '../election/observation/ObservationSystem';
import { ObservationView } from '../election/observation/ObservationView';
import { OBSERVATION_DEFINITIONS } from '../election/observation/observationDefinitions';
import { AssistancePanel } from '../ui/AssistancePanel';
import { VoterAssistance } from '../election/assistance/VoterAssistance';
import { ProceduralScenarioDirector, type ScenarioPressure } from '../election/scenarios/ProceduralScenarioDirector';
import type { DifficultyProfile } from './difficulty/difficultyProfiles';
import { CivicMetric } from '../election/civic/CivicMetric';
import { PollingUnitReadiness } from '../election/readiness/PollingUnitReadiness';
import { ReadinessDebugPanel } from '../ui/ReadinessDebugPanel';
import { ElectionClock } from '../election/clock/ElectionClock';
import { ClockIndicator } from '../ui/ClockIndicator';
import { ClockDebugPanel } from '../ui/ClockDebugPanel';
import { DialogueEngine, type DialogueWorld } from '../dialogue/DialogueEngine';
import { DialogueController, type DialogueBody } from '../dialogue/DialogueController';
import { DialoguePanel } from '../ui/DialoguePanel';
import { InvestigationRuntime } from '../investigation/InvestigationRuntime';
import { ScenarioSession } from '../investigation/ScenarioSession';
import { isVariantTemplateId, newRunSeed, type CastCandidate } from '../investigation/ScenarioGenerator';
import { baseTemplateOf, REPORT_ROLE, type VariantTemplateId } from '../investigation/scenarioPools';
import { InvestigationDebugPanel } from '../ui/InvestigationDebugPanel';
import { TRANSLATIONS } from './i18n/translations';
import { DIALOGUE_GRAPHS } from '../dialogue/dialogueContent';
import { DEV_INVESTIGATION_DIALOGUE, DEV_INVESTIGATION_DIALOGUE_ID, installDevInvestigationText } from '../dialogue/devInvestigationFixture';
import { CoverIntegrity } from '../investigation/CoverIntegrity';
import { PhoneInbox } from '../ui/phone/PhoneInbox';
import { PhonePanel } from '../ui/phone/PhonePanel';
import { buildPhoneModel, type PhoneModel } from '../ui/phone/phoneModel';
import type { DevSocialFixture } from '../dialogue/devSocialFixture';
import { CivicIndicator } from '../ui/CivicIndicator';
import { ScenarioDebugPanel } from '../ui/ScenarioDebugPanel';
import { PopulationDebugPanel } from '../ui/PopulationDebugPanel';
import { ChatterBubbleView } from '../ui/ChatterBubbleView';
import { QueueDebugView } from '../debug/QueueDebugView';
import { PedestrianDebugView } from '../debug/PedestrianDebugView';
import { OfficialService } from '../election/officials/OfficialService';
import { AccreditationService } from '../election/accreditation/AccreditationService';
import { OfficialView } from '../npc/officials/OfficialView';
import { TutorialProgression } from '../election/tutorial/TutorialProgression';
import { TUTORIAL_INTERACTION_ID, type TutorialSignals } from '../election/tutorial/tutorialSteps';
import { InteractionSystem, type InteractionPoint } from '../interaction/InteractionSystem';
import {
  getMarker,
  getMarkerRadius,
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
  isWithinMarker,
  type GameplayMarker,
} from '../world/markers';
import { TutorialPrompt } from '../ui/TutorialPrompt';
import { InteractionPrompt } from '../ui/InteractionPrompt';
import { TutorialDebugPanel } from '../ui/TutorialDebugPanel';
import { AccreditationPanel } from '../ui/AccreditationPanel';
import { Act1Completion } from '../election/completion/Act1Completion';
import { Act2Entry } from '../election/act2/Act2Entry';
import { Act1CompletionPanel } from '../ui/Act1CompletionPanel';
import { BallotSelection } from '../election/ballot/BallotSelection';
import { BallotSelectionPanel } from '../ui/BallotSelectionPanel';
import { AccreditationDebugPanel } from '../ui/AccreditationDebugPanel';
import { BallotIndicator } from '../ui/BallotIndicator';
import { TouchStickVisual } from '../ui/TouchStickVisual';
import { LocalizationService } from './i18n/LocalizationService';
import { SettingsStore } from './settings/SettingsStore';
import { DifficultyService } from './difficulty/DifficultyService';
import { DifficultySelectionScreen } from '../ui/DifficultySelectionScreen';
import { CheckpointStore } from './checkpoint/CheckpointStore';
import { LanguageSelectionScreen } from '../ui/LanguageSelectionScreen';
import { CharacterCustomizationScreen } from '../ui/CharacterCustomizationScreen';
import { OpeningMotivationScreen } from '../ui/OpeningMotivationScreen';
import { config, type GameConfig } from './config';
import { GameLoop, type FrameInfo } from './GameLoop';
import { Renderer } from './Renderer';

export interface GameOptions {
  /** Element the canvas is placed in and sized to. */
  container: HTMLElement;
  /** Element for HTML HUD/overlays. */
  hud: HTMLElement;
  config?: GameConfig;
  settings?: SettingsStore;
  i18n?: LocalizationService;
  checkpoint?: CheckpointStore;
}

/** The universal "talk to the nearest person" affordance. */
const TALK_INTERACTION_ID = 'talk_person';
/** How close the player must be for the Talk prompt to appear. */
const TALK_RADIUS = 2.2;
/** Where the dev fixture may put the player relative to the person it is inspecting. */
const DEV_FIXTURE_OFFSETS: readonly { x: number; z: number }[] = [
  { x: 0, z: 1.4 },
  { x: 1.4, z: 0 },
  { x: -1.4, z: 0 },
  { x: 0, z: -1.4 },
  { x: 1, z: 1 },
  { x: -1, z: 1 },
  { x: 1, z: -1 },
  { x: -1, z: -1 },
];

/**
 * Top-level coordinator. Creates core services, wires the loop, handles
 * resize and lifecycle. Gameplay systems (acts, player, NPCs, election state)
 * should live in their own modules and be updated from here — not written here.
 */
export class Game {
  readonly config: GameConfig;
  readonly renderer: Renderer;
  readonly cameraRig: CameraRig;
  readonly input: InputManager;
  readonly assets: AssetLoader;
  /** Where the player is in the election (act + phase). State only; no rendering. */
  readonly progress: ActStateMachine;
  readonly settings: SettingsStore;
  /** The run's difficulty: chosen in setup, fixed once Act 1 begins. Every system reads its profile live. */
  readonly difficulty: DifficultyService;
  readonly checkpoint: CheckpointStore;
  readonly i18n: LocalizationService;
  readonly playerController: PlayerController;
  readonly interactions: InteractionSystem;
  /** The voter queue: ordered slots, civilians, and the player's place in the line. */
  readonly queue: QueueSystem;
  /** Autonomous population coordinator for the polling unit. */
  readonly population: PollingPopulationDirector;
  readonly chatter: ChatterSystem;
  /** Optional, once-per-run voter help during Act 1. Later systems can subscribe to `assistance.events.helped`. */
  readonly assistance: VoterAssistance;
  /** Civic standing gained by helping; read-only for the HUD later. Never reduced. */
  readonly civic: CivicMetric;
  /**
   * Polling Unit Readiness: the unit's organisation and resilience (Act 2). Separate from Civic Trust;
   * changed only through `improve` / `degrade` by the systems that own the cause.
   */
  readonly readiness: PollingUnitReadiness;
  /** The one simulation clock (fictional time). Routines, missions, the director and the HUD read it; none keep their own timer. */
  readonly clock: ElectionClock;
  /** Branching conversations: one active at a time. Knowledge, cover and objectives are consumed from its events by their own owners. */
  readonly dialogue: DialogueEngine;
  readonly dialogueController: DialogueController;
  /** Missions, objectives and the evidence journal (Prompt 40). Inert until content is loaded (generator: Prompt 41; authored chains: Prompt 50). */
  readonly investigation: InvestigationRuntime;
  /** The seeded investigation scenario for this run: seed, variant, cast and schedules (Prompt 42). */
  readonly scenarioSession: ScenarioSession;
  private investigationTimer = 0;
  /** Hidden investigation exposure (Prompt 43). Debug views only; the player sees reactions, never the value. */
  readonly cover: CoverIntegrity;
  /** Intent of the choice being applied, so a cover signal is judged by what was actually asked. */
  private choosingIntent: string | undefined;
  private readonly investigationDebugPanel: InvestigationDebugPanel | null;
  /** DEV-only floating NPC name tags (stripped from production builds). */
  private readonly npcTags: NpcTagView | null;
  /** Dev fixture selector: seed/variant for the next run started by `restartWithScenario`. */
  private pendingRun: { readonly seed: string; readonly variant?: VariantTemplateId } | null = null;
  readonly observation: ObservationSystem;
  readonly mood: CrowdMood;
  /** Rolls and runs the polling unit's procedural edge cases (wrong unit, priority help, equipment trouble, ...). */
  readonly scenarios: ProceduralScenarioDirector;
  readonly officials: OfficialService;
  readonly officialView: OfficialView;
  /** The timed accreditation sequence at the official's desk. */
  readonly accreditation: AccreditationService;
  /** The private ballot marking step at the voting booth. Its choice is never shown elsewhere. */
  readonly ballotSelection: BallotSelection;
  /** The end of Act 1: confirmation -> `complete` phase -> short message. Later acts read `completion.handoffReady`. */
  readonly completion: Act1Completion;
  /** Starts Act 2 once Act 1 is complete and its card has closed. Act 2 phases live on `progress`. */
  readonly act2: Act2Entry;
  readonly tutorial: TutorialProgression;

  private world: DevScene;
  private readonly loop: GameLoop;
  private readonly debug: DebugOverlay | null;
  private readonly languageScreen: LanguageSelectionScreen | null;
  private readonly customizationScreen: CharacterCustomizationScreen | null;
  private readonly openingScreen: OpeningMotivationScreen | null;
  private readonly difficultyScreen: DifficultySelectionScreen | null;
  private readonly queueView: QueueView;
  private readonly chatterBubble: ChatterBubbleView;
  private readonly assistanceView: AssistanceView;
  private readonly observationView: ObservationView;
  private readonly assistancePanel: AssistancePanel;
  private readonly scenarioDebugPanel: ScenarioDebugPanel | null;
  private readonly readinessDebugPanel: ReadinessDebugPanel | null;
  private readonly clockIndicator: ClockIndicator;
  private readonly dialoguePanel: DialoguePanel;
  /** The phone (Prompt 44): player-known tasks, evidence, messages and timeline. Act 2 only. */
  private readonly phoneInbox = new PhoneInbox();
  private readonly phone: PhonePanel;
  private readonly clockDebugPanel: ClockDebugPanel | null;
  private readonly populationDebugPanel: PopulationDebugPanel | null;
  private readonly queueDebugView: QueueDebugView | null;
  /** Dev only: collider boxes, body radii and walking routes. */
  private readonly pedestrianDebugView: PedestrianDebugView | null;
  private readonly accreditationPanel: AccreditationPanel;
  private readonly ballotSelectionPanel: BallotSelectionPanel;
  private readonly completionPanel: Act1CompletionPanel;
  private readonly accreditationDebugPanel: AccreditationDebugPanel | null;
  private readonly tutorialPrompt: TutorialPrompt;
  private readonly interactionPrompt: InteractionPrompt;
  private readonly tutorialDebugPanel: TutorialDebugPanel | null;
  private readonly stickVisual: TouchStickVisual;
  private readonly ballotIndicator: BallotIndicator;
  private readonly civicIndicator: CivicIndicator;
  /** Dev only: names three existing people as ordinary / witness / hidden antagonist for UI-parity checks. */
  private devSocial: DevSocialFixture | null = null;
  /** The person the universal Talk prompt currently offers (read through `talkPoint`'s getters). */
  private readonly talkPos: { npcId: string | null; x: number; z: number } = {
    npcId: null,
    x: Number.POSITIVE_INFINITY,
    z: Number.POSITIVE_INFINITY,
  };
  private readonly talkPoint: InteractionPoint;
  private queueDisruptionCount = 0;
  private readonly soundEffects = new SoundEffects();
  private readonly atmosphereAudio = new AtmosphereAudio();
  private readonly arrivalZone: GameplayMarker;
  private readonly arrivalRadius: number;
  private readonly tutorialSignals: TutorialSignals = {
    travelled: 0,
    looked: 0,
    inArrivalZone: false,
    queued: false,
  };
  private readonly lookDelta = { x: 0, y: 0 };
  private readonly resizeObserver: ResizeObserver;
  private readonly restartMenu: HTMLDetailsElement;
  private disposed = false;
  /** True between start() and stop(); visibility pauses don't change it. */
  private wantsRunning = false;

  constructor(options: GameOptions) {
    this.config = options.config ?? config;
    // Developer-only social fixture, loaded lazily so its role labels never reach a production bundle.
    if (import.meta.env.DEV) {
      void import('../dialogue/devSocialFixture').then(({ DevSocialFixture }) => {
        if (!this.disposed) this.devSocial = new DevSocialFixture();
      });
    }

    this.renderer = new Renderer(options.container, this.config.renderer);
    this.cameraRig = new CameraRig(this.config.camera);
    this.input = new InputManager();
    this.input.addSource(new KeyboardInputSource());
    // Mouse drag and touch (stick + look) feed the same semantic actions as the keyboard.
    this.stickVisual = new TouchStickVisual(options.hud);
    this.input.addSource(
      new PointerControlsSource({
        target: options.container,
        visual: this.stickVisual,
        ...this.config.input,
      }),
    );
    this.assets = new AssetLoader();
    this.progress = new ActStateMachine({ strict: this.config.debug.strictState });
    this.settings = options.settings ?? new SettingsStore();
    this.checkpoint = options.checkpoint ?? new CheckpointStore();
    this.i18n = options.i18n ?? new LocalizationService(this.settings.getLanguage());
    this.difficulty = new DifficultyService({
      initial: this.settings.getDifficulty(),
      persist: (level) => this.settings.setDifficulty(level),
    });
    const profile = () => this.difficulty.profile;

    // Keep i18n synchronized with settings store changes
    this.settings.events.on('languageChanged', ({ language }) => {
      this.i18n.setLanguage(language);
    });

    this.world = new DevScene(this.config);

    // Initialize character appearance from stored settings
    this.world.player.setAppearance(this.settings.getAppearance());
    this.settings.events.on('appearanceChanged', ({ appearance }) => {
      this.world.player.setAppearance(appearance);
    });

    // Player control, interactions and the queue seam
    const spawn = getMarker('player_spawn')?.position ?? { x: 0, y: 0, z: 21 };
    this.playerController = new PlayerController({
      target: this.world.player.root,
      input: this.input,
      collision: this.world.collision,
      pedestrians: () => this.queue.civilians,
      settings: this.config.player,
      spawn: { ...spawn, yaw: Math.PI },
    });
    const queueBase = this.config.queue;
    this.queue = new QueueSystem({
      slots: getQueueSlotPoses(),
      departureRoute: getQueueDepartureRoute(),
      stations: getPollingStationPoses(),
      exitRoute: getVoterExitRoute(),
      observationPoses: getObservationPoses(),
      // The walk-away grace is a timing window, so difficulty scales it; the rule itself is unchanged.
      settings: {
        ...queueBase,
        get driftGraceSeconds() {
          return queueBase.driftGraceSeconds * profile().interactionTimeAllowance;
        },
      },
      collision: this.world.collision,
    });
    this.mood = new CrowdMood({ settings: this.config.mood, rates: profile });
    // One run seed for the population (identities, intentions) and the investigation scenario. A save brings its own
    // seed back, so a resumed run rebuilds the same people and the same scenario; otherwise this is a new run.
    const savedInvestigation = this.checkpoint.state?.investigation;
    const runSeed = savedInvestigation?.seed ?? newRunSeed();
    this.population = new PollingPopulationDirector({
      runSeed,
      queue: this.queue,
      config: this.config.population,
      nowSeconds: () => this.clock?.elapsedSeconds ?? 0,
      stations: getPollingStationPoses(),
      exitRoute: getVoterExitRoute(),
      observationPoses: getObservationPoses(),
      arrivalPressure: profile,
      // How the crowd feels nudges what people do around the line. Calm changes nothing.
      mood: () => this.mood.effects,
    });
    this.chatter = new ChatterSystem({
      i18n: this.i18n,
      mood: () => this.chatterMood(),
    });
    this.chatterBubble = new ChatterBubbleView({
      parent: options.hud,
      chatter: this.chatter,
    });
    this.assistance = new VoterAssistance({ timeoutScale: () => profile().interactionTimeAllowance });
    this.civic = new CivicMetric({
      ...this.config.civic,
      recoveryMultiplier: () => profile().trustRecoveryMultiplier,
      lossMultiplier: () => profile().trustLossMultiplier,
    });
    this.readiness = new PollingUnitReadiness({
      settings: this.config.readiness,
      // Difficulty scales how far each change moves readiness; it never moves it by itself.
      rates: profile,
    });
    this.clock = new ElectionClock(this.config.clock);
    this.checkpoint.setClockProvider(() => this.clock.toSave());
    this.scenarios = new ProceduralScenarioDirector({
      queue: this.queue,
      population: this.population,
      assistance: this.assistance,
      tuning: this.config.scenarios,
      // Cases start only once the player has control, the tutorial card is gone and nothing covers the screen.
      canStart: () => this.canInteract() && !this.tutorialPromptVisible() && !this.assistance.isActive,
      // A restless crowd is slower to settle when helped; a calm one leaves the difficulty's cooperation as it is.
      pressure: () => this.scenarioPressure(),
    });
    // Helping earns a little civic standing (once per case, capped per run). Skipping costs nothing.
    this.assistance.events.on('helped', ({ id, civicDelta }) => {
      this.civic.reward(civicDelta, id);
    });
    this.observation = new ObservationSystem({
      definitions: OBSERVATION_DEFINITIONS,
      tuning: this.config.observation,
      world: () => this.observationWorld(),
      cues: () => {
        const p = profile();
        return {
          noticeRadius: p.observationNoticeRadius,
          dwellSeconds: p.observationDwellSeconds,
          coneHalfAngleDegrees: p.observationConeDegrees,
          marker: p.observationMarker,
          contextLine: p.observationContextLine,
        };
      },
      // Only after voting, with control, and with nothing covering the screen.
      canObserve: () =>
        !this.progress.is('act1_vote') &&
        this.controlsActive() &&
        !this.accreditation.isControlLocked &&
        !this.ballotSelection.isControlLocked &&
        !this.tutorialPromptVisible() &&
        !this.assistance.isActive,
      deliverClue: (situation, item) => this.deliverObservationClue(situation.civilianId, situation.x, situation.z, item),
    });
    // A short "you notice..." line, only if nothing else is already on the single message line.
    this.observation.events.on('noticed', ({ line }) => {
      if (line && !this.interactionPrompt.isShowingMessage) this.interactionPrompt.showMessage(this.i18n.t(line));
    });
    this.wireCrowdMood();
    this.observationView = new ObservationView();
    this.world.scene.add(this.observationView.root);
    this.investigation = new InvestigationRuntime(
      {
        clockMinutes: () => this.clock.minutesOfDay,
        // Content people are bound to roster people by the scenario generator (Prompt 41). Until then an id the roster
        // has never seen is "not bound yet", not "gone", so a fixture's sources are not judged unreachable.
        availability: (id) => (this.population.roster.get(id) ? this.population.roster.availability(id) : 'available'),
      },
      () => this.clock.elapsedSeconds,
    );
    const milestones = this.config.clock.milestones.map((m) => m.atMinutes);
    const closeMinutes = milestones.length > 0 ? Math.max(...milestones) : this.config.clock.startMinutes + 360;
    this.scenarioSession = new ScenarioSession({
      runtime: this.investigation,
      people: () => this.castPeople(),
      forceIntention: (bodyId, intention, opts) => this.population.forceIntention(bodyId, intention, opts),
      timing: { clockStartMinutes: this.config.clock.startMinutes, closeMinutes },
      hasTextKey: (key) => key in TRANSLATIONS.en && key in TRANSLATIONS.pcm,
    });
    this.scenarioSession.events.on('failed', ({ seed, issues }) => {
      if (import.meta.env.DEV) console.warn(`[scenario] seed ${seed} produced no valid scenario`, issues);
    });
    const savedTemplate = savedInvestigation ? baseTemplateOf(savedInvestigation.variantId) : null;
    this.scenarioSession.begin(runSeed, isVariantTemplateId(savedTemplate) ? savedTemplate : undefined);
    // Cover reads hidden allegiance only from the running scenario; difficulty sets how much a mistake costs and how
    // plainly the reaction reads, never whether greeting is safe.
    this.cover = new CoverIntegrity({
      allegianceOf: (id) => (this.scenarioSession.isActive ? this.investigation.allegianceOf(id) : null),
      atSeconds: () => this.clock.elapsedSeconds,
      signalScale: () => profile().coverSignalScale,
      cueClarity: () => profile().coverCueClarity,
    });
    // Exposure asks the scenario owner for its one authored revision; refusals (too late, already reported, benign)
    // change nothing. The revision commits through the runtime, whose change event saves.
    this.cover.events.on('exposed', ({ atSeconds, byNpcId }) => {
      const r = this.scenarioSession.requestRevision(this.clock.minutesOfDay, atSeconds);
      if (import.meta.env.DEV) console.info(`[cover] exposed by ${byNpcId} at ${this.clock.timeText}: revision ${r.ok ? `applied -> ${r.toVariantId}` : `refused (${r.reason})`}`);
    });
    this.checkpoint.setInvestigationProvider(() => {
      const persisted = this.scenarioSession.persisted();
      return persisted && this.scenarioSession.isActive ? { ...persisted, cover: this.cover.snapshot() } : persisted;
    });
    // Conversations. The world answers come from the real owners: the investigation runtime for knowledge, evidence
    // and objectives (empty until content is loaded, so nobody knows anything and no objective exists).
    // A dev-only fixture may mark a witness as knowing something, to prove casual talk never discloses it.
    const dialogueWorld: DialogueWorld = {
      availability: (id) => this.population.roster.availability(id),
      personality: (id) => this.population.roster.get(id)?.profile.personalityId,
      role: (id) => this.population.roster.get(id)?.profile.roleId,
      mood: () => this.mood.state,
      queueState: () => this.currentQueueState(),
      knows: (id, knowledgeId) => this.investigation.knows(id, knowledgeId) || (this.devSocial?.knows(id, knowledgeId) ?? false),
      evidenceAtLeast: (claimId, minimum) => this.investigation.evidence.isAtLeast(claimId, minimum),
      objectiveStatus: (id) => this.investigation.missions.statusOf(id),
      clockMinutes: () => this.clock.minutesOfDay,
      atSeconds: () => this.clock.elapsedSeconds,
      scenarioRevision: () => this.investigation.scenarioState?.revision ?? 0,
      // Someone who cut the player off avoids further talk this run: a brief acknowledgement, never a lock.
      declines: (id) => (this.cover.hasWithdrawn(id) ? 'dialogue.cover.avoid' : null),
    };
    // The dev investigative fixture (Prompt 43) and its text are registered only in development builds.
    if (import.meta.env.DEV) installDevInvestigationText(TRANSLATIONS);
    this.dialogue = new DialogueEngine({ graphs: import.meta.env.DEV ? [...DIALOGUE_GRAPHS, DEV_INVESTIGATION_DIALOGUE] : DIALOGUE_GRAPHS, world: dialogueWorld });
    this.dialogueController = new DialogueController({
      engine: this.dialogue,
      bodyOf: (id) => this.bodyForNpc(id),
      candidates: () => this.population.roster.records().map((r) => r.profile.id),
      canStart: () => this.canInteract() && !this.tutorialPromptVisible() && !this.assistance.isActive && !this.clock.isPaused,
      availabilityOf: (id) => this.population.roster.availability(id),
      // Only people who are standing still and not in the middle of a private act are offered a chat. Busy people
      // (an official at the desk, a voter waiting) still answer with a short deferral.
      canTalkTo: (id) => {
        const record = this.population.roster.get(id);
        if (!record) return false;
        if (record.profile.roleId === 'official') return true;
        const body = this.population.civilians.find((c) => c.id === record.bodyId);
        if (!body) return false;
        if (body.isMoving) return false;
        return !['voting_privately', 'casting_ballot', 'departed', 'leaving', 'leaving_polling_area'].includes(body.state);
      },
    });
    // What a conversation reveals becomes evidence; dialogue may point at an objective but never resolves one.
    this.dialogue.events.on('chose', ({ intent }) => {
      this.choosingIntent = intent;
    });
    this.dialogue.events.on('domain', ({ event }) => {
      this.investigation.handleDialogueDomain(event);
      // Only a hidden antagonist reacts; anyone else's answer is unchanged (cover owner decides, from hidden state).
      const reaction = this.cover.handleSignal(event, this.choosingIntent);
      if (!reaction) return;
      this.dialogue.react(reaction.npcId, reaction.lineKey, reaction.kind === 'withdraw');
      const bodyId = this.population.roster.get(reaction.npcId)?.bodyId;
      if (!bodyId) return;
      this.queueView.react(bodyId);
      // Someone who cuts the player off actually leaves: once the conversation releases them they walk out of the
      // polling area and come back later (the population owner decides when it is safe to move them).
      if (reaction.kind === 'withdraw') this.population.withdrawFromPlayer(bodyId);
    });
    this.dialogue.events.on('objectiveRequested', ({ objectiveId, status }) => this.investigation.handleObjectiveRequest(objectiveId, status));
    this.dialogue.events.on('deferred', ({ deferKey }) => this.interactionPrompt.showMessage(this.i18n.t(deferKey), 3000));
    // The people who ask for help are also human NPCs with their own conversation card. Their meetings and the
    // helped flag are tracked in the same bounded social memory (no score or readiness effect is added here).
    this.assistance.events.on('opened', ({ id }) => this.dialogue.social.noteConversation(id, this.clock.elapsedSeconds));
    this.assistance.events.on('helped', ({ id }) => this.dialogue.markHelped(id));
    // One neutral prompt for every person: it yields to any context action (board, line, desk, help, booth), so it
    // never covers official service or a private voter, and it carries no role, allegiance or knowledge cue.
    const talkPos = this.talkPos;
    this.talkPoint = {
      id: TALK_INTERACTION_ID,
      radius: TALK_RADIUS,
      labelKey: 'interaction.talk',
      yields: true,
      get x(): number {
        return talkPos.x;
      },
      get z(): number {
        return talkPos.z;
      },
      enabled: () =>
        this.talkPos.npcId !== null &&
        this.canInteract() &&
        !this.tutorialPromptVisible() &&
        !this.assistance.isActive &&
        !this.clock.isPaused,
      onInteract: () => {
        const npcId = this.talkPos.npcId;
        if (npcId) this.dialogueController.talkTo(npcId);
      },
    };
    this.assistanceView = new AssistanceView(this.assistance);
    this.assistanceView.setMarkerGuidance(profile);
    this.world.scene.add(this.assistanceView.root);
    this.assistancePanel = new AssistancePanel({ parent: options.hud, i18n: this.i18n, assistance: this.assistance, guidance: profile });
    this.dialoguePanel = new DialoguePanel({ parent: options.hud, i18n: this.i18n, engine: this.dialogue });
    // The phone reads only the player-known journal projection (difficulty decides when a revision is visible), the
    // visible clock and readiness band, and each source's public role. It never reads cover or scenario state.
    this.phone = new PhonePanel({
      parent: options.hud,
      i18n: this.i18n,
      inbox: this.phoneInbox,
      model: () => this.phoneModel(),
      clockStartMinutes: this.config.clock.startMinutes,
      canOpen: () => this.controlsActive() && !this.accreditation.isControlLocked && !this.ballotSelection.isControlLocked,
    });
    this.queueView = new QueueView(this.queue, this.population);
    this.queueView.setFidget(() => this.mood.effects.fidgetScale);
    this.world.scene.add(this.queueView.root);
    this.officials = new OfficialService(this.queue, this.progress);
    this.accreditation = new AccreditationService(this.officials, this.config.accreditation);
    this.ballotSelection = new BallotSelection(this.officials);
    this.completion = new Act1Completion(this.officials, this.progress, this.config.completion);
    this.act2 = new Act2Entry(this.progress, this.completion);
    this.officialView = new OfficialView(this.officials);
    this.world.scene.add(this.officialView.root);
    this.queueDebugView = import.meta.env.DEV && this.config.debug.enabled && this.config.debug.showQueue ? new QueueDebugView(this.queue) : null;
    if (this.queueDebugView) this.world.scene.add(this.queueDebugView.root);
    this.pedestrianDebugView = import.meta.env.DEV && this.config.debug.enabled
      ? new PedestrianDebugView(this.queue, this.world.collision, {
          colliders: this.config.debug.showColliders,
          routes: this.config.debug.showRoutes,
        })
      : null;
    if (this.pedestrianDebugView) this.world.scene.add(this.pedestrianDebugView.root);
    this.interactions = new InteractionSystem();
    // A fallback prompt, so any contextual point in range wins over it.
    this.interactions.register(this.talkPoint);

    const zone = getMarker('arrival_zone');
    const zoneRadius = zone ? getMarkerRadius(zone) : undefined;
    if (!zone || zoneRadius === undefined) throw new Error('PU-01 is missing a valid arrival_zone marker');
    this.arrivalZone = zone;
    this.arrivalRadius = zoneRadius;

    const board = getMarker('info_board_point');
    const queueStart = getMarker('queue_start');
    if (!board || !queueStart) throw new Error('PU-01 is missing the notice board or queue start marker');
    this.interactions.register({
      id: TUTORIAL_INTERACTION_ID,
      x: board.position.x,
      z: board.position.z,
      radius: this.config.tutorial.interactionRadius,
      labelKey: 'interaction.infoBoard',
      enabled: () => this.canInteract(),
    });
    this.interactions.register({
      id: 'queue_join',
      x: queueStart.position.x,
      z: queueStart.position.z,
      radius: this.config.tutorial.interactionRadius,
      labelKey: 'interaction.joinQueue',
      // Offered at the tutorial's join step, so the player cannot join ahead of
      // it, and again afterwards (phase 'queue') if they lose their place.
      enabled: () =>
        this.canInteract() &&
        !this.queue.isPlayerQueued &&
        (this.tutorial.activeStepId === 'joinQueue' ||
          this.progress.is('act1_vote', 'queue') ||
          // After a debug "reset accreditation" the player queues up again.
          (this.progress.is('act1_vote', 'accreditation') && !this.officials.isAccredited)),
    });

    // Procedural cases put a voter in front of the player for a while: offer "talk" only while they wait.
    this.scenarios.events.on('situationStarted', ({ requestId, x, z, radius }) => {
      this.interactions.register({
        id: `assist:${requestId}`,
        x,
        z,
        radius,
        labelKey: 'assist.talk',
        enabled: () => this.canInteract() && !this.tutorialPromptVisible() && this.assistance.canOpen(requestId),
      });
    });
    this.scenarios.events.on('situationEnded', ({ requestId }) => this.interactions.unregister(`assist:${requestId}`));
    // Short notes from the officials: shown when they are near the player, or when they concern the whole unit.
    this.scenarios.events.on('notice', ({ key, x, z }) => {
      const p = this.world.player.root.position;
      if (x === null || z === null || Math.hypot(p.x - x, p.z - z) < 14) {
        this.interactionPrompt.showMessage(this.i18n.t(key));
      }
    });
    this.scenarios.events.on('mood', () => {
      const p = this.world.player.root.position;
      const item = DELAY_CHATTER[Math.floor(Math.random() * DELAY_CHATTER.length)]!;
      this.chatter.triggerRandomChatter(p.x, p.z, this.queue.civilians, item);
    });

    const accreditationPoint = getMarker('accreditation_point');
    if (accreditationPoint) {
      this.interactions.register({
        id: 'official_accreditation',
        x: accreditationPoint.position.x,
        z: accreditationPoint.position.z,
        radius: 1.8,
        labelKey: 'interaction.accreditation',
        enabled: () => this.canInteract() && this.accreditation.canBegin,
      });
    }

    const ballotPoint = getMarker('ballot_collection_point');
    if (ballotPoint) {
      this.interactions.register({
        id: 'official_ballot',
        x: ballotPoint.position.x,
        z: ballotPoint.position.z,
        radius: 1.8,
        labelKey: 'interaction.collect_ballot',
        enabled: () => this.canInteract() && this.officials.isBallotEligible(),
      });
    }

    const votingBoothPoint = getMarker('voting_booth_point');
    if (votingBoothPoint) {
      this.interactions.register({
        id: 'voting_booth',
        x: votingBoothPoint.position.x,
        z: votingBoothPoint.position.z,
        radius: 1.8,
        labelKey: 'interaction.votingBooth',
        enabled: () => this.canInteract() && this.ballotSelection.canOpen,
      });
    }

    const depositPoint = getMarker('ballot_deposit_point');
    if (depositPoint) {
      this.interactions.register({
        id: 'ballot_deposit',
        x: depositPoint.position.x,
        z: depositPoint.position.z,
        radius: 1.8,
        labelKey: 'interaction.ballotBox',
        enabled: () => this.canInteract() && this.officials.canDepositBallot(),
      });
    }

    // World-side reactions to act changes. Registered before the tutorial so the
    // world is already prepared (counters zeroed, camera following) when the
    // tutorial takes its starting measurements.
    this.progress.events.on('phaseChanged', ({ to }) => {
      if (to === 'arrival') this.cameraRig.startFollow();
    });
    this.progress.events.on('reset', () => this.resetWorldState());
    // A conversation does not survive a change of act; within an act it re-reads the world as phases change.
    this.progress.events.on('actChanged', () => this.dialogue.cancel('interrupted'));

    // Act 2: same world, same people, same difficulty and civic metric. Only the act and its save change.
    this.act2.events.on('started', () => {
      this.mood.reset(); // The crowd starts calm.
      this.scenarioSession.activate(); // The investigation begins once the player has voted.
      this.interactionPrompt.showMessage(this.i18n.t('act2.started'));
      this.phone.setAvailable(true);
      this.phoneInbox.welcome(this.clock.elapsedSeconds);
      this.syncPhone();
      this.saveAct2Checkpoint();
    });
    this.progress.events.on('phaseChanged', (e) => {
      if (e.act === 'act2_polling') this.saveAct2Checkpoint();
    });
    // Readiness changes are discrete events (never per frame), so each one is saved while in Act 2.
    this.readiness.events.on('changed', () => this.saveAct2Checkpoint());
    // Time: milestones are discrete too. The pre_close milestone asks the phase owner to move Act 2 to
    // pre_close whenever that is a legal step; it never ends Act 2 or closes voting by itself.
    this.clock.events.on('milestone', ({ id }) => {
      this.syncPreClosePhase();
      if (this.scenarioSession.isActive) this.phoneInbox.milestone(id, this.clock.elapsedSeconds);
      this.saveAct2Checkpoint();
    });
    this.progress.events.on('phaseChanged', () => this.syncPreClosePhase());
    this.progress.events.on('actChanged', () => this.syncPreClosePhase());

    this.tutorial = new TutorialProgression({
      machine: this.progress,
      signals: () => this.readTutorialSignals(),
      thresholds: {
        moveDistance: this.config.tutorial.moveDistance,
        lookRadians: this.config.tutorial.lookRadians,
        // Difficulty decides how soon a stuck player is offered the hint (the prompt is always shown).
        get hintDelaySeconds() {
          return profile().tutorialHintDelaySeconds;
        },
      },
      onSkipJoinQueue: () => {
        this.queue.joinPlayer();
      },
    });

    this.tutorialPrompt = new TutorialPrompt({ parent: options.hud, i18n: this.i18n, tutorial: this.tutorial });
    this.interactionPrompt = new InteractionPrompt({
      parent: options.hud,
      i18n: this.i18n,
      interactions: this.interactions,
      // The on-screen button is just another way to produce the `interact` action.
      onActivate: () => this.input.tap('interact', 'ui'),
    });
    this.accreditationPanel = new AccreditationPanel({
      parent: options.hud,
      i18n: this.i18n,
      accreditation: this.accreditation,
    });
    this.ballotSelectionPanel = new BallotSelectionPanel({
      parent: options.hud,
      i18n: this.i18n,
      selection: this.ballotSelection,
    });
    this.completionPanel = new Act1CompletionPanel({
      parent: options.hud,
      i18n: this.i18n,
      completion: this.completion,
    });
    // The confirmation note gives way to the completion card; control is never locked.
    this.completion.events.on('completed', () => {
      // Also fired when a run resumes in a later act: that run's own save must not be overwritten.
      if (!this.progress.is('act1_vote')) return;
      this.interactionPrompt.clearMessage();
      this.checkpoint.save({
        phase: 'complete',
        isAccredited: true,
        hasBallot: false,
        hasSelectedVote: true,
        hasVoted: true,
        spawnId: 'ballot_deposit_point',
        pendingPartyId: null,
      });
    });
    this.ballotIndicator = new BallotIndicator({
      parent: options.hud,
      i18n: this.i18n,
      officials: this.officials,
    });
    this.civicIndicator = new CivicIndicator({
      parent: options.hud,
      i18n: this.i18n,
      civic: this.civic,
    });
    this.accreditationDebugPanel = this.config.debug.enabled
      ? new AccreditationDebugPanel({
          parent: options.hud,
          accreditation: this.accreditation,
          canRewind: () => this.progress.is('act1_vote', 'queue') || this.progress.is('act1_vote', 'accreditation'),
        })
      : null;
    // Clear the earlier "you are at the front" note so it does not sit behind the card.
    this.accreditation.events.on('started', () => {
      this.interactionPrompt.clearMessage();
      this.chatter.clearCurrent();
    });
    // Once the card closes and control is back, point the player at the ballot desk.
    this.accreditation.events.on('closed', ({ outcome }) => {
      if (outcome === 'success') {
        this.interactionPrompt.showMessage(this.i18n.t('official.accreditation.verified'));
        this.checkpoint.save({
          phase: 'accreditation',
          isAccredited: true,
          hasBallot: false,
          hasSelectedVote: false,
          hasVoted: false,
          spawnId: 'accreditation_point',
        });
      }
    });
    // Camera transitions into privacy-focused framing at voting booth, returning smoothly on close
    this.ballotSelection.events.on('opened', () => {
      const booth = getMarker('voting_booth_point')?.position ?? { x: 6.8, y: 0, z: -2.8 };
      this.cameraRig.setPrivacyFraming({
        position: { x: booth.x, y: 1.65, z: booth.z + 0.9 },
        lookAt: { x: booth.x, y: 0.95, z: booth.z - 0.8 },
      });
      this.interactionPrompt.clearMessage();
      this.chatter.clearCurrent();
    });
    this.ballotSelection.events.on('confirmed', () => {
      this.cameraRig.setPrivacyFraming(null);
      this.interactionPrompt.showMessage(this.i18n.t('voting.completed'));
    });
    this.ballotSelection.events.on('cancelled', () => {
      this.cameraRig.setPrivacyFraming(null);
    });
    this.scenarioDebugPanel =
      import.meta.env.DEV && this.config.debug.enabled
        ? new ScenarioDebugPanel({ parent: options.hud, director: this.scenarios, difficulty: this.difficulty })
        : null;
    this.readinessDebugPanel =
      import.meta.env.DEV && this.config.debug.enabled
        ? new ReadinessDebugPanel({ parent: options.hud, readiness: this.readiness })
        : null;
    this.clockIndicator = new ClockIndicator({ parent: options.hud, i18n: this.i18n, clock: this.clock });
    this.clockDebugPanel =
      import.meta.env.DEV && this.config.debug.enabled ? new ClockDebugPanel({ parent: options.hud, clock: this.clock }) : null;
    this.populationDebugPanel =
      import.meta.env.DEV && this.config.debug.enabled
        ? new PopulationDebugPanel({ parent: options.hud, director: this.population })
        : null;
    this.tutorialDebugPanel = this.config.debug.enabled
      ? new TutorialDebugPanel({ parent: options.hud, tutorial: this.tutorial })
      : null;

    this.interactions.events.on('interacted', ({ point }) => {
      if (point.id.startsWith('assist:')) {
        if (this.assistance.open(point.id.slice('assist:'.length))) {
          this.interactionPrompt.clearMessage();
          this.chatter.clearCurrent();
        }
        return;
      }
      if (point.id === TUTORIAL_INTERACTION_ID) {
        this.interactionPrompt.showMessage(this.i18n.t('interaction.infoBoard.text'));
        this.tutorial.notifyInteraction(point.id);
      } else if (point.id === 'queue_join') {
        const result = this.queue.joinPlayer();
        if (!result.ok && result.reason === 'full') this.interactionPrompt.showMessage(this.i18n.t('queue.full'));
      } else if (point.id === 'official_accreditation') {
        // Starts the timed sequence; repeated presses and wrong states are refused inside.
        this.accreditation.begin();
      } else if (point.id === 'official_ballot') {
        const ok = this.officials.collectBallot();
        if (ok) this.interactionPrompt.showMessage(this.i18n.t('official.ballot.issued'));
      } else if (point.id === 'voting_booth') {
        // Opens the ballot card. Entering the booth is the one moment the ballot may appear.
        if (this.ballotSelection.open().ok) {
          this.interactionPrompt.clearMessage();
        }
      } else if (point.id === 'ballot_deposit') {
        if (!this.officials.canDepositBallot()) return;

        this.soundEffects.playDeposit();
        this.world.pollingUnit.depositPaper(true);
        this.world.player.setHasBallot(false);

        const ok = this.officials.depositBallot();
        if (ok) {
          this.interactionPrompt.showMessage(this.i18n.t('voting.voteCast'));
        }
      }
    });

    this.officials.events.on('ballotCollected', () => {
      this.world.player.setHasBallot(true);
      this.checkpoint.save({
        phase: 'ballot_received',
        isAccredited: true,
        hasBallot: true,
        hasSelectedVote: false,
        hasVoted: false,
        spawnId: 'ballot_collection_point',
      });
    });
    this.officials.events.on('ballotMarked', () => {
      // The only place the mark is read outside the ballot: so a reload in the booth keeps the paper as marked.
      // It is dropped from the save at the deposit, and from memory too (see OfficialService.recordVoteCast).
      this.checkpoint.save({
        phase: 'voting',
        isAccredited: true,
        hasBallot: true,
        hasSelectedVote: true,
        hasVoted: false,
        spawnId: 'voting_booth_point',
        pendingPartyId: this.officials.ballot?.selectedPartyId ?? null,
      });
    });
    this.officials.events.on('voteCast', () => {
      this.world.player.setHasBallot(false);
      // Completing the voting flow correctly gives a modest, non-farmable civic reward
      this.civic.reward(this.config.civic.votingFlowCompletedReward, 'voting_flow_completed');
      this.checkpoint.save({
        phase: 'ballot_cast',
        isAccredited: true,
        hasBallot: false,
        hasSelectedVote: true,
        hasVoted: true,
        spawnId: 'ballot_deposit_point',
        pendingPartyId: null,
      });
    });
    this.officials.events.on('reset', () => {
      this.world.player.setHasBallot(false);
    });
    this.tutorial.events.on('completed', () => {
      if (this.queue.isPlayerQueued) {
        this.interactionPrompt.showMessage(this.i18n.t('tutorial.complete'));
      }
    });

    // Queue feedback. Joining during the tutorial is covered by the tutorial's own
    // completion message; these cover everything after that.
    this.queue.events.on('playerJoined', () => {
      if (this.tutorial.isCompleted) this.interactionPrompt.showMessage(this.i18n.t('queue.rejoined'));
    });
    this.queue.events.on('driftWarning', () => this.interactionPrompt.showMessage(this.i18n.t('queue.drift')));
    this.queue.events.on('playerLeft', ({ reason }) => {
      if (reason === 'walked_away') {
        this.interactionPrompt.showMessage(this.i18n.t('queue.lost'));
        this.queueDisruptionCount++;
        if (this.queueDisruptionCount >= this.config.civic.queueDisruptionThreshold) {
          const penalty = this.civic.penalize(this.config.civic.queueDisruptionPenalty, `queue_disruption_${this.queueDisruptionCount}`);
          if (penalty < 0) {
            this.interactionPrompt.showMessage(this.i18n.t('queue.disrupted'));
          }
        }
      }
    });
    this.queue.events.on('playerReachedFront', () => this.interactionPrompt.showMessage(this.i18n.t('queue.atFront')));

    this.debug =
      this.config.debug.enabled && this.config.debug.showFps
        ? new DebugOverlay(options.hud, this.input, () => this.debugInfo())
        : null;

    // Language selection overlay for Act 1 setup phase
    this.languageScreen = new LanguageSelectionScreen({
      parent: options.hud,
      settings: this.settings,
      i18n: this.i18n,
      onConfirm: (_lang) => {
        this.languageScreen?.hide();
        if (this.progress.is('act1_vote', 'setup')) {
          this.customizationScreen?.show();
        }
      },
    });

    // Character customization overlay for Act 1 setup phase
    this.customizationScreen = new CharacterCustomizationScreen({
      parent: options.hud,
      settings: this.settings,
      i18n: this.i18n,
      onAppearanceChanged: (appearance) => {
        this.world.player.setAppearance(appearance);
      },
      onBack: () => {
        this.customizationScreen?.hide();
        this.difficultyScreen?.hide();
        this.languageScreen?.show();
      },
      onConfirm: (_appearance) => {
        this.customizationScreen?.hide();
        if (this.progress.is('act1_vote', 'setup')) {
          this.difficultyScreen?.show();
        }
      },
    });
    this.customizationScreen.hide();

    // Difficulty: how much guidance and how much pressure. The election rules are the same at every level.
    this.difficultyScreen = new DifficultySelectionScreen({
      parent: options.hud,
      i18n: this.i18n,
      current: () => this.difficulty.level,
      onBack: () => {
        this.difficultyScreen?.hide();
        this.customizationScreen?.show();
      },
      onConfirm: (level) => {
        this.difficulty.setLevel(level);
        this.difficultyScreen?.hide();
        if (this.progress.is('act1_vote', 'setup')) {
          this.openingScreen?.show();
        }
      },
    });

    // Opening motivation sequence overlay
    this.openingScreen = new OpeningMotivationScreen({
      parent: options.hud,
      i18n: this.i18n,
      onContinue: () => {
        this.atmosphereAudio.unlock();
        if (this.progress.is('act1_vote', 'setup')) {
          this.progress.transitionToPhase('arrival');
          this.checkpoint.save({
            phase: 'arrival',
            isAccredited: false,
            hasBallot: false,
            hasSelectedVote: false,
            hasVoted: false,
            spawnId: 'player_spawn',
          });
        }
      },
    });
    this.openingScreen.hide();

    this.restartMenu = document.createElement('details');
    this.restartMenu.className = 'act-restart interactive';
    const restartLabel = document.createElement('summary');
    this.restartMenu.append(restartLabel);
    const restart = document.createElement('button');
    const fullSetup = document.createElement('button');
    for (const button of [restart, fullSetup]) {
      button.type = 'button';
      button.addEventListener('click', () => {
        if (window.confirm(this.i18n.t('restart.confirm'))) this.restart(button === fullSetup);
      });
      this.restartMenu.append(button);
    }
    // Opening the replay/settings menu is an explicit pause: the clock and the whole simulation hold still.
    this.restartMenu.addEventListener('toggle', () => {
      if (this.restartMenu.open) this.clock.pause('settings');
      else this.clock.resume('settings');
    });
    const localizeRestart = () => {
      restartLabel.textContent = this.i18n.t('restart.menu');
      restart.textContent = this.i18n.t('restart.replay');
      fullSetup.textContent = this.i18n.t('restart.fullSetup');
    };
    localizeRestart();
    this.i18n.events.on('languageChanged', localizeRestart);
    options.hud.append(this.restartMenu);

    // React to phase changes and reset
    this.progress.events.on('phaseChanged', ({ to }) => {
      // Difficulty is fixed for the run once Act 1 begins; going back to setup frees it again.
      if (to === 'setup') this.difficulty.unlock();
      else this.difficulty.lock();
      if (to === 'setup') {
        this.openingScreen?.hide();
        this.customizationScreen?.hide();
        this.difficultyScreen?.hide();
        this.languageScreen?.show();
      } else {
        this.languageScreen?.hide();
        this.customizationScreen?.hide();
        this.difficultyScreen?.hide();
        this.openingScreen?.hide();
      }
    });

    this.progress.events.on('reset', ({ to }) => {
      this.openingScreen?.reset();
      if (to.act === 'act1_vote' && to.phase === 'setup') this.difficulty.unlock();
      else this.difficulty.lock();
      if (to.act === 'act1_vote' && to.phase === 'setup') {
        this.openingScreen?.hide();
        this.customizationScreen?.hide();
        this.difficultyScreen?.hide();
        this.languageScreen?.show();
      } else {
        this.languageScreen?.hide();
        this.customizationScreen?.hide();
        this.difficultyScreen?.hide();
        this.openingScreen?.hide();
      }
    });

    this.loop = new GameLoop(
      { update: (f) => this.update(f), render: (f) => this.render(f) },
      this.config.loop.maxDeltaSeconds,
    );

    // ResizeObserver catches container changes that window 'resize' misses
    // (mobile URL bar, orientation, devtools docking).
    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(options.container);
    window.addEventListener('resize', this.handleResize);
    if (this.pedestrianDebugView) window.addEventListener('keydown', this.handleDebugKeys);
    // Dev only: F8 starts a conversation with the nearest person until the player-facing talk prompt exists (Prompt 39).
    if (import.meta.env.DEV && this.config.debug.enabled) window.addEventListener('keydown', this.handleDialogueDebugKey);
    document.addEventListener('visibilitychange', this.handleVisibility);

    // Registered before resuming on purpose. `progress.restore(cp)` below notifies the phase/act owners, and one of
    // them saves immediately; that save must already be able to read the restored (or primed) inbox, or it would
    // overwrite the stored checkpoint with a phone-less state.
    this.checkpoint.setPhoneProvider(() => (this.scenarioSession.isActive ? this.phoneInbox.snapshot() : null));

    // Resume from saved checkpoint if available and past setup
    const cp = this.checkpoint.state;
    let phoneRestored = false;
    if (cp && cp.phase !== 'setup') {
      const targetMarker = getMarker(cp.spawnId);
      if (targetMarker) {
        this.playerController.teleportTo({
          x: targetMarker.position.x,
          y: targetMarker.position.y,
          z: targetMarker.position.z,
          yaw: Math.PI,
        });
      }
      // Readiness first: entering Act 2 below saves a checkpoint, which must carry the restored values.
      if (cp.act === 'act2_polling') this.readiness.restore(cp.readiness);
      // Same seed and variant were regenerated above; now put back what the player had learned (never a reroll).
      if (cp.act === 'act2_polling' && this.scenarioSession.activate()) {
        this.scenarioSession.restore(cp.investigation);
        // Same cover as when saved: processed signals stay processed, so nothing is penalised twice.
        this.cover.restore(cp.investigation?.cover);
        // Same messages, read state and seen keys: nothing already said is said again.
        phoneRestored = this.phoneInbox.restore(cp.phone);
        this.phone.setAvailable(true);
      }
      // Time resumes from the saved moment; nothing is added for the time the game was closed.
      this.clock.restore(cp.clockSeconds);
      // A save from before the phone existed: what is already known counts as said (no flood of old news), and the
      // phone introduces itself once.
      if (cp.act === 'act2_polling' && this.scenarioSession.isActive && !phoneRestored) {
        this.phoneInbox.prime(this.investigation.journal({ showOutdated: this.investigation.revisionVisible(this.difficulty.profile.revisionDisclosure) }), this.clock.minutesOfDay);
        this.phoneInbox.welcome(this.clock.elapsedSeconds);
      }
      // People who cut the player off stay away after a reload too (the population itself is not saved yet). After the
      // clock restore, so their return time counts from the saved moment.
      if (cp.act === 'act2_polling') {
        for (const npcId of this.cover.withdrawn) {
          const bodyId = this.population.roster.get(npcId)?.bodyId;
          if (bodyId) this.population.withdrawFromPlayer(bodyId);
        }
      }
      this.officials.restoreState(cp);
      if (cp.hasBallot) {
        this.world.player.setHasBallot(true);
      }
      if (cp.hasSelectedVote) {
        this.ballotSelection.restoreConfirmed();
      }
      if (cp.hasVoted) {
        this.world.pollingUnit.depositPaper(true);
      }
      this.progress.restore(cp);
      this.cameraRig.startFollow();
      this.languageScreen?.hide();
      this.customizationScreen?.hide();
      this.difficultyScreen?.hide();
      this.openingScreen?.hide();
      this.difficulty.lock();
    }

    // Learned evidence and objective changes are discrete events: save each while in Act 2. Subscribed after the resume
    // above, so restoring cannot write a half-restored state.
    this.investigation.events.on('changed', () => {
      if (this.scenarioSession.isActive) this.saveAct2Checkpoint();
    });
    this.cover.events.on('changed', () => {
      if (this.scenarioSession.isActive) this.saveAct2Checkpoint();
    });
    // The phone follows the journal: each change may add a message (deduplicated). Every meaningful inbox change
    // saves: new messages, messages marked read, and silently seen keys. `changed` is emitted after the whole
    // journal derivation, so the checkpoint carries the resulting inbox rather than a partially updated one.
    this.investigation.events.on('changed', () => this.syncPhone());
    this.phoneInbox.events.on('changed', () => {
      if (this.scenarioSession.isActive) this.saveAct2Checkpoint();
    });
    this.syncPhone();
    this.investigationDebugPanel =
      import.meta.env.DEV && this.config.debug.enabled
        ? new InvestigationDebugPanel({
            parent: options.hud,
            session: this.scenarioSession,
            runtime: this.investigation,
            roster: () => this.population.roster,
            endSeconds: (closeMinutes - this.config.clock.startMinutes) * 60,
            restartWith: (seed, variant) => this.restartWithScenario(seed, variant),
            tellNearest: () => this.devTellNearest(),
            cover: this.cover,
            revisionDisclosure: () => this.difficulty.profile.revisionDisclosure,
            investigateNearest: () => this.devTalkNearest(DEV_INVESTIGATION_DIALOGUE_ID),
            reportFindings: () => this.devReportFindings(),
          })
        : null;
    this.npcTags =
      import.meta.env.DEV && this.debug
        ? new NpcTagView({
            parent: options.hud,
            toolbar: this.debug.bar,
            camera: () => this.cameraRig.camera,
            anchors: () => this.devNpcTagAnchors(),
          })
        : null;

    this.handleResize();
  }

  get running(): boolean {
    return this.loop.running;
  }

  get player(): PlayerCharacter {
    return this.world.player;
  }

  get worldScene(): DevScene {
    return this.world;
  }

  start(): void {
    if (this.disposed) return;
    this.wantsRunning = true;
    if (!document.hidden) this.loop.start();
  }

  stop(): void {
    this.wantsRunning = false;
    this.loop.stop();
    this.input.releaseAll();
  }

  /**
   * Replay from the start of Act 1 with saved preferences, or with setup defaults restored.
   * Works from any act: every system clears its own state on the progress `reset` event.
   */
  restart(fullSetup = false): void {
    if (this.disposed) return;
    if (fullSetup) {
      this.settings.reset();
      this.difficulty.setLevel(this.settings.getDifficulty(), { force: true });
    }
    this.progress.reset();
  }

  /** Dev fixture selector: a fresh run (back to setup) with this seed and, optionally, a fixed variant. */
  restartWithScenario(seed: string, variant?: VariantTemplateId): void {
    if (this.disposed) return;
    this.pendingRun = { seed, variant };
    this.restart();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.restartMenu.remove();
    this.tutorialDebugPanel?.dispose();
    this.atmosphereAudio.dispose();
    this.soundEffects.dispose();
    this.phone.dispose();
    this.phoneInbox.dispose();
    this.dialoguePanel.dispose();
    this.dialogueController.dispose();
    this.dialogue.dispose();
    this.investigationDebugPanel?.dispose();
    this.npcTags?.dispose();
    this.scenarioSession.dispose();
    this.cover.dispose();
    this.investigation.dispose();
    this.assistancePanel.dispose();
    this.assistanceView.dispose();
    this.observationView.dispose();
    this.mood.dispose();
    this.observation.dispose();
    this.scenarioDebugPanel?.dispose();
    this.readinessDebugPanel?.dispose();
    this.readiness.dispose();
    this.clockDebugPanel?.dispose();
    this.populationDebugPanel?.dispose();
    this.clockIndicator.dispose();
    this.clock.dispose();
    this.scenarios.dispose();
    this.assistance.dispose();
    this.chatterBubble.dispose();
    this.chatter.dispose();
    this.accreditationDebugPanel?.dispose();
    this.accreditationPanel.dispose();
    this.completionPanel.dispose();
    this.act2.dispose();
    this.completion.dispose();
    this.ballotSelectionPanel.dispose();
    this.ballotSelection.dispose();
    this.ballotIndicator.dispose();
    this.civicIndicator.dispose();
    this.accreditation.dispose();
    this.officialView.dispose();
    this.officials.dispose();
    this.population.dispose();
    window.removeEventListener('keydown', this.handleDebugKeys);
    window.removeEventListener('keydown', this.handleDialogueDebugKey);
    this.pedestrianDebugView?.dispose();
    this.queueDebugView?.dispose();
    this.queueView.dispose();
    this.queue.dispose();
    this.interactionPrompt.dispose();
    this.tutorialPrompt.dispose();
    this.tutorial.dispose();
    this.interactions.dispose();
    this.stickVisual.dispose();
    this.openingScreen?.dispose();
    this.customizationScreen?.dispose();
    this.languageScreen?.dispose();
    this.difficultyScreen?.dispose();
    this.difficulty.dispose();
    this.settings.dispose();
    this.checkpoint.dispose();
    this.i18n.dispose();
    this.debug?.dispose();
    this.input.dispose();
    this.progress.dispose();
    this.assets.clear();
    this.world.dispose();
    this.renderer.dispose();
  }

  private update(frame: FrameInfo): void {
    const dt = frame.delta;
    const active = this.controlsActive();

    // Order: read input -> simulate -> interactions -> tutorial -> camera.
    // Look is always drained so nothing queued before control begins can jump the camera later.
    this.input.consumeLook(this.lookDelta);
    // The clock starts when the player takes control (Act 1 leaves setup) and slows while a conversation is read.
    if (active) this.clock.start();
    // The phone gets the same bounded reading allowance as a conversation: time slows briefly, it never stops.
    this.clock.setReading(this.assistance.isActive || this.dialogue.isActive || this.phone.isOpen);
    // Explicit pause (settings menu, dev pause): the simulation holds still; only the display redraws.
    if (this.clock.isPaused) {
      this.clockIndicator.update();
      this.clockDebugPanel?.render();
      this.populationDebugPanel?.render();
      this.investigationDebugPanel?.render();
      this.input.endFrame();
      return;
    }
    this.clock.update(dt);
    this.clockIndicator.update();
    this.clockDebugPanel?.render();
    this.populationDebugPanel?.render();
    this.investigationDebugPanel?.render();
    // While the accreditation card is up the player stands still; looking around stays free.
    const locked = this.accreditation.isControlLocked || this.ballotSelection.isControlLocked || this.dialogueController.isControlLocked || this.phone.isOpen;
    if (active) {
      this.cameraRig.applyLook(this.lookDelta.x, this.lookDelta.y);
      if (!locked) this.playerController.update(dt, this.cameraRig.yaw);
    }

    const pos = this.world.player.root.position;
    this.cameraRig.setFollowTarget(pos.x, pos.y + this.config.camera.follow.targetHeight, pos.z);
    this.updateTalkTarget(pos.x, pos.z);
    this.interactions.update(pos.x, pos.z, active && !locked && this.input.wasPressed('interact'));
    this.queue.update(dt, pos.x, pos.z);
    this.population.update(dt);
    this.scenarios.update(dt);
    if (this.moodActive()) this.mood.update(dt, this.moodSample());
    this.observation.update(dt, { x: pos.x, z: pos.z, yaw: this.cameraRig.yaw });
    this.observationView.update(dt, this.observation.markers());
    // Helping is optional and never holds the player: anything that covers the screen just closes it.
    if (locked || this.tutorialPromptVisible()) this.assistance.dismiss('interrupted');
    this.dialogueController.update(pos.x, pos.z);
    // Windows closing and witnesses leaving depend on the clock, not on an event: re-check about once a second.
    this.investigationTimer += dt;
    if (this.investigationTimer >= 1) {
      this.investigationTimer = 0;
      this.investigation.update();
      if (this.scenarioSession.isActive) this.cover.update();
      this.syncPhone();
    }
    this.assistance.update(dt, pos.x, pos.z);
    this.assistancePanel.update();
    this.assistanceView.update(dt, pos.x, pos.z, this.scenarios.markerTargets());
    this.scenarioDebugPanel?.render();
    if (active && !locked && !this.tutorialPromptVisible() && !this.assistance.isActive) {
      this.chatter.update(dt, pos.x, pos.z, this.queue.civilians);
    } else {
      this.chatter.clearCurrent();
    }
    this.atmosphereAudio.update(dt);
    this.accreditation.update(dt);
    this.completion.update(dt);
    this.accreditationPanel.update();
    this.tutorial.update(dt);

    this.world.update(dt);
    this.queueView.update(dt);
    this.officialView.update(dt, pos.x, pos.z);
    this.queueDebugView?.update();
    this.pedestrianDebugView?.update(pos.x, pos.z);
    this.cameraRig.update(dt);
    this.debug?.update(frame);
    this.npcTags?.update(dt);
    this.input.endFrame();
  }

  /** After the pre_close milestone, moves Act 2 to pre_close when that is a legal step (once, no loops). */
  private syncPreClosePhase(): void {
    if (!this.clock.hasFired('pre_close')) return;
    const s = this.progress.state;
    if (s.act !== 'act2_polling' || s.phase === 'pre_close' || s.phase === 'complete') return;
    if (this.progress.canTransitionToPhase('pre_close')) this.progress.transitionToPhase('pre_close');
  }

  /**
   * The phone's player-known model. Built from the journal projection under the current difficulty (Hard shows a
   * revision only once the player has grounds), the visible clock, the readiness band and public roles.
   */
  private phoneModel(): PhoneModel {
    const profile = this.difficulty.profile;
    return buildPhoneModel({
      journal: this.investigation.journal({ showOutdated: this.investigation.revisionVisible(profile.revisionDisclosure) }),
      guidance: profile.phoneGuidance,
      nowMinutes: this.clock.minutesOfDay,
      clockStartMinutes: this.config.clock.startMinutes,
      milestones: this.config.clock.milestones,
      readinessBand: this.progress.state.act === 'act2_polling' ? this.readiness.band : null,
      roleOf: (id) => this.population.roster.get(id)?.profile.roleId,
    });
  }

  /** New messages from the journal (deduplicated) and a redraw of the open phone. Cheap when nothing changed. */
  private syncPhone(): void {
    if (this.scenarioSession.isActive) {
      const showOutdated = this.investigation.revisionVisible(this.difficulty.profile.revisionDisclosure);
      this.phoneInbox.syncJournal(this.investigation.journal({ showOutdated }), this.clock.minutesOfDay, this.clock.elapsedSeconds);
    }
    this.phone.refresh();
  }

  /** Act 2 saves only where the act stands; the player has voted, so nothing about the ballot is kept. */
  private saveAct2Checkpoint(): void {
    const s = this.progress.state;
    if (s.act !== 'act2_polling') return;
    this.checkpoint.save({
      act: 'act2_polling',
      phase: s.phase,
      isAccredited: true,
      hasBallot: false,
      hasSelectedVote: true,
      hasVoted: true,
      spawnId: 'ballot_deposit_point',
      readiness: this.readiness.toSave(),
    });
  }

  /** The player has control once Act 1 is past setup (language, appearance, opening). */
  private controlsActive(): boolean {
    return !this.progress.is('act1_vote', 'setup');
  }

  /** Interactions are offered once the player has control and no card is covering the screen. */
  private canInteract(): boolean {
    return this.controlsActive() && !this.accreditation.isControlLocked && !this.ballotSelection.isControlLocked && !this.dialogueController.isControlLocked && !this.phone.isOpen;
  }

  /** A coarse, visible description of the line, used only to pick a fitting casual line. */
  private currentQueueState(): 'quiet' | 'steady' | 'long' | 'closed' {
    if (this.queue.isClosed) return 'closed';
    const length = this.queue.length;
    return length <= 2 ? 'quiet' : length <= 6 ? 'steady' : 'long';
  }

  /**
   * Where a logical NPC's body is, if it has one now. Officials stand behind the desk and are never moved by a
   * conversation, so their body only supplies a position and no-op holds.
   */
  private bodyForNpc(id: string): DialogueBody | null {
    const record = this.population.roster.get(id);
    if (!record) return null;
    const civilian = this.population.civilians.find((c) => c.id === record.bodyId);
    if (civilian) return civilian;
    if (record.profile.roleId === 'official') {
      const marker = getMarker(record.bodyId);
      if (marker) {
        return { x: marker.position.x, z: marker.position.z, hold: () => {}, releaseHold: () => {} };
      }
    }
    return null;
  }

  /** Refreshes which person the neutral Talk prompt points at. Called once per frame before interactions. */
  private updateTalkTarget(px: number, pz: number): void {
    if (!this.canInteract() || this.dialogue.isActive) {
      this.talkPos.npcId = null;
      this.talkPos.x = Number.POSITIVE_INFINITY;
      this.talkPos.z = Number.POSITIVE_INFINITY;
      return;
    }
    const target = this.dialogueController.talkTarget(px, pz, TALK_RADIUS);
    this.talkPos.npcId = target?.npcId ?? null;
    this.talkPos.x = target?.x ?? Number.POSITIVE_INFINITY;
    this.talkPos.z = target?.z ?? Number.POSITIVE_INFINITY;
  }

  private tutorialPromptVisible(): boolean {
    const snap = this.tutorial.snapshot();
    return snap.state === 'active' && !!snap.step;
  }

  private readTutorialSignals(): Readonly<TutorialSignals> {
    const s = this.tutorialSignals;
    s.travelled = this.playerController.distanceTravelled;
    s.looked = this.cameraRig.lookTravel;
    s.inArrivalZone = isWithinMarker(
      this.arrivalZone,
      this.playerController.x,
      this.playerController.z,
      this.arrivalRadius,
    );
    s.queued = this.queue.isPlayerQueued;
    return s;
  }

  /** Act 1 reset: everything the player did returns to how it was before arrival. */
  private resetWorldState(): void {
    this.playerController.resetToSpawn();
    this.cameraRig.stopFollow();
    this.world.player.setHasBallot(false);
    this.world.pollingUnit.clearDepositedPaper();
    this.ballotSelection.reset();
    this.checkpoint.clear();
    this.restartMenu.open = false;
    this.i18n.setLanguage(this.settings.getLanguage());
    this.world.player.setAppearance(this.settings.getAppearance());
    this.atmosphereAudio.reset();
    this.soundEffects.dispose();
    // Scenarios first: they hand voters, the line and any equipment trouble back before those reset.
    this.scenarios.reset();
    this.observation.reset();
    this.mood.reset();
    this.queueDisruptionCount = 0;
    this.civic.reset();
    this.readiness.reset();
    this.clock.reset();
    // A new run gets a new seed (or the dev selector's); population and scenario both follow it.
    const run = this.pendingRun ?? { seed: newRunSeed() };
    this.pendingRun = null;
    this.population.reset(run.seed); // Also resets the queue before reseeding civilians.
    this.chatter.reset();
    this.assistance.reset();
    this.dialogueController.reset(); // After the population reset: the held body is already gone, releasing it is harmless.
    this.devSocial?.reset();
    this.scenarioSession.begin(run.seed, run.variant); // Empties the runtime; it reloads when Act 2 starts.
    this.cover.reset();
    this.phoneInbox.reset();
    this.phone.reset();
    this.phone.setAvailable(false);
    this.choosingIntent = undefined;
    this.investigationTimer = 0;
    this.talkPos.npcId = null;
    this.talkPos.x = Number.POSITIVE_INFINITY;
    this.talkPos.z = Number.POSITIVE_INFINITY;
    this.assistancePanel.update();
    this.accreditation.reset();
    this.officials.reset();
    this.interactions.reset();
    this.interactionPrompt.clearMessage();
    this.input.reset();
  }

  private render(_frame: FrameInfo): void {
    this.renderer.render(this.world.scene, this.cameraRig.camera);
  }

  /**
   * Dev only: F8 talks to the nearest person; F9 cycles the social-role fixture (ordinary / key witness / hidden
   * antagonist), teleporting next to them and opening the same neutral casual conversation.
   */
  private readonly handleDialogueDebugKey = (e: KeyboardEvent): void => {
    if (e.key !== 'F8' && e.key !== 'F9') return;
    e.preventDefault();
    if (e.key === 'F8') {
      const p = this.world.player.root.position;
      const npc = this.dialogueController.nearestNpc(p.x, p.z, 4);
      if (npc) this.dialogueController.talkTo(npc);
      return;
    }
    this.runDevSocialFixture();
  };

  private runDevSocialFixture(): void {
    const fixture = this.devSocial;
    if (!fixture) return;
    if (this.queue.isPlayerQueued) {
      this.interactionPrompt.showMessage('DEV social fixture: leave the queue first, then press F9.', 4000);
      return;
    }
    fixture.ensure(this.population.roster.records());
    const assignment = fixture.next();
    if (!assignment) {
      this.interactionPrompt.showMessage('DEV social fixture: no people to assign yet.', 4000);
      return;
    }
    const body = this.bodyForNpc(assignment.npcId);
    if (!body) {
      this.interactionPrompt.showMessage(`DEV social fixture: ${assignment.role} has no body right now.`, 4000);
      return;
    }
    const spot = this.findDevSpotNear(body.x, body.z);
    this.dialogue.cancel('user');
    this.playerController.teleportTo({ x: spot.x, z: spot.z, yaw: Math.atan2(body.x - spot.x, body.z - spot.z) });
    const result = this.dialogueController.talkTo(assignment.npcId);
    const outcome = result.ok ? (result.resumed ? 'resumed' : 'opened') : result.reason;
    this.interactionPrompt.showMessage(
      `DEV social fixture: ${assignment.role} · ${assignment.npcId} (${assignment.bodyId}) · ${outcome}`,
      6000,
    );
  }

  /** A clear spot a short step from a person, so the dev fixture can stand the player in front of them. */
  private findDevSpotNear(x: number, z: number): { x: number; z: number } {
    for (const offset of DEV_FIXTURE_OFFSETS) {
      const px = x + offset.x;
      const pz = z + offset.z;
      if (!this.world.collision.isBlocked(px, pz, 0.5)) return { x: px, z: pz };
    }
    return { x: x + 1.4, z };
  }

  /** Dev only: F6 toggles collider boxes + body radii, F7 toggles walking routes. */
  private readonly handleDebugKeys = (e: KeyboardEvent): void => {
    const view = this.pedestrianDebugView;
    if (!view) return;
    if (e.key === 'F6') {
      e.preventDefault();
      view.setColliders(!view.collidersVisible);
    } else if (e.key === 'F7') {
      e.preventDefault();
      view.setRoutes(!view.routesVisible);
    }
  };

  private readonly handleResize = (): void => {
    const { width, height } = this.renderer.resize();
    this.cameraRig.setAspect(width, height);
  };

  private readonly handleVisibility = (): void => {
    // Pause while hidden; the clamped delta covers the rest on resume.
    if (document.hidden) {
      this.clock.pause('hidden');
      this.saveAct2Checkpoint();
      this.input.releaseAll();
      this.loop.stop();
    } else {
      this.clock.resume('hidden');
      if (this.wantsRunning && !this.disposed) this.loop.start();
    }
  };

  /** Crowd mood only exists once the player has voted: Act 1 behaves exactly as it always did. */
  private moodActive(): boolean {
    return this.progress.state.act === 'act2_polling';
  }

  private moodSample(): CrowdMoodSample {
    const civs = this.population.civilians;
    let delayed = false;
    for (const c of civs) {
      if (c.heldFor === 'bvas') {
        delayed = true;
        break;
      }
    }
    return {
      queueHeld: this.queue.isProgressHeld,
      queueClosed: this.queue.isClosed,
      queueLength: this.queue.length,
      accreditationDelayed: delayed,
      crowdSize: civs.length,
    };
  }

  private wireCrowdMood(): void {
    const when = (fn: () => void) => () => {
      if (this.moodActive()) fn();
    };
    this.assistance.events.on('helped', when(() => this.mood.apply('assistance_success')));
    this.scenarios.events.on('mood', when(() => this.mood.apply('grumble')));
    this.scenarios.events.on('cutoffChanged', ({ closed }) => {
      if (closed && this.moodActive()) this.mood.apply('line_cutoff');
    });
    this.scenarios.events.on('ended', ({ scenarioId, helped, reason }) => {
      if (reason !== 'done' || !this.moodActive()) return;
      // Officials getting the line moving again settles people; a voter nobody helped leaves a sour note.
      if (scenarioId === 'bvas_malfunction' || scenarioId === 'queue_cutoff') this.mood.apply('reassurance');
      else if (!helped) this.mood.apply('case_ignored');
    });
  }

  private readonly chatterMoodCache = new Map<string, ChatterMood>();

  private chatterMood(): ChatterMood {
    const state = this.mood.state;
    let m = this.chatterMoodCache.get(state);
    if (!m) {
      const e = this.mood.effects;
      m = { state, intervalScale: e.chatterIntervalScale, lineChance: e.moodLineChance };
      this.chatterMoodCache.set(state, m);
    }
    return m;
  }

  private scenarioPressureCache: { base: DifficultyProfile; coop: number; value: ScenarioPressure } | null = null;

  private scenarioPressure(): ScenarioPressure {
    const base = this.difficulty.profile;
    const coop = this.mood.effects.cooperation;
    const c = this.scenarioPressureCache;
    if (c && c.base === base && c.coop === coop) return c.value;
    const value: ScenarioPressure = coop === 1 ? base : { ...base, npcCooperation: base.npcCooperation * coop };
    this.scenarioPressureCache = { base, coop, value };
    return value;
  }

  /** Observation's plain-data view of the polling unit. */
  private observationWorld(): ObservationWorld {
    const tail = this.queue.length > 0 ? this.queue.slotPose(this.queue.length - 1) : this.queue.slotPose(0);
    const needing: ObservedHelpRequest[] = [];
    const active = this.scenarios.snapshot().active;
    for (const m of this.scenarios.markerTargets()) {
      needing.push({ id: m.id, x: m.x, z: m.z, civilianId: null }); // the voter stands at the marker, so the nearest voter speaks
    }
    const gate = getMarker('security_gate_officer')?.position ?? { x: 0, z: 14 };
    const desk = getMarker('accreditation_point')?.position ?? { x: 4, z: -2 };
    const start = getMarker('queue_start')?.position ?? this.queue.slotPose(0);
    return {
      queue: {
        length: this.queue.length,
        capacity: this.queue.capacity,
        closed: this.queue.isClosed,
        held: this.queue.isProgressHeld,
        tail: { x: tail.x, z: tail.z },
      },
      people: this.population.civilians.map((c) => ({ id: c.id, x: c.x, z: c.z, state: c.state, blockedSeconds: c.blockedSeconds })),
      needingHelp: needing,
      deviceFault: this.queue.isProgressHeld || active.some((a) => a.scenario === 'bvas_malfunction'),
      places: { gate: { x: gate.x, z: gate.z }, desk: { x: desk.x, z: desk.z }, queueStart: { x: start.x, z: start.z } },
    };
  }

  /** Has the voter in question (or the nearest free one) say a clue aloud. */
  private deliverObservationClue(civilianId: string | null, x: number, z: number, item: ChatterItem): boolean {
    const civs = this.population.civilians;
    let speaker = civilianId ? civs.find((c) => c.id === civilianId) : undefined;
    if (!speaker) {
      let best = 6;
      for (const c of civs) {
        const d = Math.hypot(c.x - x, c.z - z);
        if (d < best) {
          best = d;
          speaker = c;
        }
      }
    }
    return speaker ? this.chatter.speak(item, speaker) : false;
  }

  /** The people the scenario may cast: roster records at run start (public identity only; officials apart). */
  private castPeople(): { candidates: CastCandidate[]; officials: CastCandidate[] } {
    const candidates: CastCandidate[] = [];
    const officials: CastCandidate[] = [];
    for (const r of this.population.roster.records()) {
      const c: CastCandidate = { npcId: r.profile.id, bodyId: r.bodyId, roleId: r.profile.roleId, personalityId: r.profile.personalityId, scheduleId: r.profile.scheduleId };
      (r.profile.roleId === 'official' ? officials : candidates).push(c);
    }
    return { candidates, officials };
  }

  /**
   * Dev only: the nearest person within 4 m discloses whatever they hold in this scenario, through the same domain
   * event the dialogue engine emits (deduplicated). Stands in for authored investigative dialogue (Prompt 53).
   */
  /** Tag text per visible NPC: body id, visible role and (dev-only hidden truth) scenario slot. */
  private devNpcTagAnchors(): NpcTagAnchor[] {
    const recordByBody = new Map(this.population.roster.records().map((r) => [r.bodyId, r]));
    const slotByBody = new Map((this.scenarioSession.generated?.cast ?? []).map((b) => [b.bodyId, b.slot]));
    const tag = (bodyId: string): { text: string; cast: boolean } => {
      const record = recordByBody.get(bodyId);
      const slot = slotByBody.get(bodyId);
      const parts = [bodyId.replace(/^official_/, ''), record?.profile.roleId, slot].filter(Boolean);
      return { text: parts.join(' · '), cast: slot !== undefined };
    };
    const out: NpcTagAnchor[] = [];
    for (const c of this.population.civilians) {
      if (c.state === 'departed') continue;
      out.push({ key: c.id, x: c.x, y: 1.98, z: c.z, ...tag(c.id) });
    }
    for (const o of this.officialView.positions()) out.push({ key: o.id, x: o.x, y: o.y + 1.98, z: o.z, ...tag(o.id) });
    return out;
  }

  private devTellNearest(): string {
    if (!this.scenarioSession.isActive) return 'Investigation starts in Act 2 (after voting).';
    const p = this.world.player.root.position;
    const npcId = this.dialogueController.nearestNpc(p.x, p.z, 4);
    if (!npcId) return 'Nobody within 4 m.';
    const binding = this.scenarioSession.generated?.cast.find((b) => b.npcId === npcId);
    const body = this.population.roster.get(npcId)?.bodyId ?? npcId;
    // What they hold in the RUNNING variant (after a revision the insider/confirmer hold the changed plans instead).
    const held = this.investigation.heldKnowledge(npcId);
    if (!binding || held.length === 0) return `${body}: knows nothing relevant (ordinary person).`;
    const recorded = held.filter((knowledgeId) =>
      this.investigation.handleDialogueDomain({
        type: 'knowledge_disclosed',
        npcId,
        knowledgeId,
        eventId: `knowledge_disclosed:${npcId}:${knowledgeId}`,
        atSeconds: this.clock.elapsedSeconds,
        scenarioRevision: this.investigation.scenarioState?.revision ?? 0,
      }),
    );
    return `${body} (${binding.slot}): ${recorded.length > 0 ? `recorded ${recorded.join(',')}` : 'already told you this'}`;
  }

  /** Dev only: opens a conversation (the Prompt 43 investigative fixture) with the nearest person within 3 m. */
  private devTalkNearest(dialogueId: string): string {
    if (!this.scenarioSession.isActive) return 'Investigation starts in Act 2 (after voting).';
    const p = this.world.player.root.position;
    const npcId = this.dialogueController.nearestNpc(p.x, p.z, 3);
    if (!npcId) return 'Nobody within 3 m.';
    const body = this.population.roster.get(npcId)?.bodyId ?? npcId;
    const r = this.dialogueController.talkTo(npcId, dialogueId, false);
    return r.ok ? `Investigating ${body} (fixture conversation open).` : `${body}: ${r.reason}${'deferKey' in r && r.deferKey ? ` (${r.deferKey})` : ''}`;
  }

  /**
   * Dev only: reports every claim the player holds that a report objective is about, plus any stale claim, to an
   * official (stand-in for the in-world report conversation of Prompts 49/53).
   */
  private devReportFindings(): string {
    if (!this.scenarioSession.isActive) return 'Investigation starts in Act 2 (after voting).';
    const content = this.investigation.loadedContent;
    const reportable = new Set(content.missions.flatMap((m) => m.objectives).flatMap((o) => (o.requirement.kind === 'report_claim' ? [o.requirement.claimId] : [])));
    const held = [...new Set(this.investigation.evidence.records().map((r) => r.claimId))].filter((c) => reportable.has(c) || this.investigation.evidence.claimStatus(c) === 'outdated');
    if (held.length === 0) return 'Nothing to report yet.';
    return held
      .map((claimId) => {
        const r = this.investigation.report(claimId, REPORT_ROLE);
        const what = r.ok ? r.outcome : r.reason === 'outdated' ? 'outdated (official: "that no longer matches what we are hearing")' : r.reason;
        return `${claimId.replace('claim_', '')}: ${what}`;
      })
      .join(' | ');
  }

  private debugInfo(): string {
    const r = this.renderer.three.info.render;
    const c = this.renderer.canvas;
    const { act, phase } = this.progress.state;
    const t = this.tutorial.snapshot();
    const step = t.step ? `${t.stepIndex + 1}/${t.stepCount} ${t.step.id}` : t.state;
    return (
      `${act} / ${phase ?? '-'} [${this.i18n.language}]\n` +
      `tutorial ${step}\n` +
      `walked ${this.playerController.distanceTravelled.toFixed(1)}m  look ${this.cameraRig.lookTravel.toFixed(2)}rad\n` +
      `${this.queueDebugLine()}\n` +
      `NPC routines ${this.population.roster.records().slice(0, 8).map(n => `${n.bodyId}→${n.profile.id.split(':').at(-1)} ${n.profile.scheduleId}/${n.availability}`).join(' | ')}\n` +
      (this.devSocial ? `social fixture ${this.devSocial.summary()}  (F9 cycles)\n` : '') +
      `clock ${this.clock.timeText}${this.clock.started ? '' : ' (not started)'}${this.clock.isPaused ? ' PAUSED' : ''}\n` +
      `difficulty ${this.difficulty.level}${this.difficulty.isLocked ? '' : ' (unlocked)'}  civic ${Math.round(this.civic.value * 10) / 10}  readiness ${this.readiness.score.toFixed(0)} ${this.readiness.band}  mood ${this.mood.state} ${this.mood.snapshot().intensity.toFixed(0)}  noticed ${this.observation.noticedCategories.join(',') || '-'}  cases ${this.scenarios.snapshot().active.map((a) => a.scenario).join(',') || '-'}${this.queue.isClosed ? ' LINE-CLOSED' : ''}${this.queue.isProgressHeld ? ' DEVICE-DOWN' : ''}\n` +
      `assist ${this.assistance.isActive ? `talking:${this.assistance.activeRequestId}` : '-'}\n` +
      `accreditation ${this.accreditation.status}${this.accreditation.status === 'in_progress' ? ` ${Math.round(this.accreditation.progress * 100)}%` : ''}\n` +
      `ballot ${this.ballotSelection.status}  act1 ${this.completion.status}${this.completion.handoffReady ? ' handoff-ready' : ''}\n` + // status only: never which option
      `draws ${r.calls}  tris ${r.triangles}\nview ${c.width}x${c.height}`
    );
  }

  private queueDebugLine(): string {
    const q = this.queue.snapshot();
    const pop = this.population.getSnapshot();
    const you = q.playerSlot > 0 ? `you #${q.playerSlot}` : 'you -';
    const next = q.nextReleaseIn === null ? '' : ` next ${q.nextReleaseIn.toFixed(1)}s`;
    const drift = q.driftSeconds > 0 ? ` drift ${q.driftSeconds.toFixed(1)}s` : '';
    const active = this.population.civilians
      .filter((c) => c.state !== 'queued' && c.state !== 'departed')
      .map((c) => `${c.id}:${c.state}`)
      .join(' ');
    const voters = active.length > 0 ? `\nvoters ${active}` : '';
    const popLine = `\npop ${pop.totalCivilians}/${pop.maxTotalCivilians} (queue:${pop.queuedVoters} active:${pop.activeVoters} obs:${pop.observers} soc:${pop.socialCivilians} loiter:${pop.loiteringCivilians})`;
    return `queue ${q.flow} ${you}${next}${drift}${popLine}${voters}`;
  }
}
