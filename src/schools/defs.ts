// The eight schools. Four teach what the world will let you do if you pay it, four teach what to do with your hands.
// Each has its own way of talking; if you can swap two masters' lines and nobody notices, one of them is wrong.
import type { Talent, Value } from '../sim/psyche';
import type { Way } from '../sim/orgs';

export type Sid = 'pal' | 'rain' | 'cold' | 'spent' | 'stair' | 'yoke' | 'low' | 'tar';
export interface SchoolDef {
  id: Sid; name: string; short: string; magic: boolean; color: number;
  /** a place of its own, or the town it keeps a hall in */
  seat: string; hall?: boolean; way: Way; creed: Partial<Record<Value, number>>; titles: string[]; rivals: Sid[]; gift: Talent[];
  blurb: string; price: string; wrong: string;
  /** a fitting first head for a hall school is found by these */
  jobs: string[];
  say: {
    master: string[]; pupil: string[]; member: string[];
    /** to somebody not yet in */
    ask: string; test: string; passed: string; reject: string;
    teach: string; unready: string; rankUp: string; expel: string; twoHats: string;
    rival: Partial<Record<Sid, string>>;
  };
}

export const SCHOOLS: SchoolDef[] = [
  { id: 'pal', name: 'The Palimpsest', short: 'Palimpsest', magic: true, color: 0x9ae0b0, seat: 'palimpsest', way: 'wisest', creed: { truth: 1, craft: 0.6, tradition: 0.5, pleasure: -0.3 }, titles: ['blank', 'scrivener', 'reader', 'Keeper of the Margin'], rivals: ['stair'], gift: ['recall', 'wit', 'gift'], jobs: ['scribe'],
    blurb: 'Ink and memory magic written over the world. Reality yields to whoever records what stood there before.',
    price: 'Every working erases a memory. Scribes record the loss in the margin before they spend it.',
    wrong: 'The Keeper holds the ledgers, and could rewrite a name into someone else entirely.',
    say: {
      master: ['The margin records that I once had a quick temper. I trust the ink over my recollection.', 'Precision keeps this order intact. Careless scribes forget why they came here.', 'The chronicle lists rain for your arrival, though the sky is clear. Someone has been drafting ahead.'],
      pupil: ['I traded a childhood winter to seal a cracked gate. The margin says it was snow.', 'My ledger lists my age as nineteen twice over, so I take the ink at its word.', 'I keep a sealed list of memories I must never spend, though the third line already puzzles me.'],
      member: ['My margin notes that we spoke previously. I trust it was civil.', 'Your name stands in the current register with nothing entered beside it yet.', 'The second reading of an erasure always bites deeper than the first.'],
      ask: 'Admission requires proof that you understand what memory costs.', test: 'Surrender one true memory of a place you have walked. Once spent, you will not miss it.', passed: 'The erasure is complete. I have noted in the margin that you yielded it steadily.', reject: 'Denied. My register notes a refusal under your likeness, and I honour past rulings.',
      teach: 'Sit straight and read the line back until the memory leaves your tongue.', unready: 'The register marks you unready for higher script.', rankUp: 'Your title has been amended in the ledger, and the ink is dry.', expel: 'I have struck your name from the rolls. Within a week no clerk here will recall you.', twoHats: 'The margin shows you keep another school in your ledgers without declaration.',
      rival: { stair: 'The Second Stair claims we washed a page of their chronicle. Our ledger states otherwise in fresh ink.' } } },
  { id: 'rain', name: 'The Raincount', short: 'Raincount', magic: true, color: 0x6ab0e8, seat: 'raincount', way: 'richest', creed: { craft: 0.6, safety: 0.5, power: 0.6, care: -0.3 }, titles: ['bucket', 'factor', 'reeve of clouds', 'Comptroller'], rivals: ['spent'], gift: ['gift', 'cunning', 'wit'], jobs: ['merchant', 'scribe'],
    blurb: 'Weather is never conjured from nothing. It is drawn on credit from another valley and entered on the books.',
    price: 'Another parish goes dry when you call down a squall. The factors tally every storm owed.',
    wrong: 'The books balance on parchment while the debtor villages wait in dust.',
    say: {
      master: ['Every cloud over this ridge carries a town name and a due date.', 'We broker rain at fair rates, and only fools confuse credit with gift.', 'A drought is merely an unpaid balance viewed from the dry end.'],
      pupil: ['I spilled an hour of sleet over the yard by mistake, and now I owe thirty buckets to the west valley.', 'My mother farms down the road, and she still wonders why her spring ran dry.', 'Weigh the wind first, draw the cloud second, and tally the ledger before you dry your sleeves.'],
      member: ['Clear skies overhead, and someone down the valley is paying for them.', 'Our cisterns look full, yet on paper the house is deeply overdrawn.', 'Keep your signature ready if you want water drawn on credit.'],
      ask: 'Before you draw a single cloud, you must inspect the parish that pays for it.', test: 'Travel to the town holding our largest rain note. Ask a farmer how the season holds, then return.', passed: 'You inspected the debtor side of our books and still came back. Sign the roll.', reject: 'No credit extended here.',
      teach: 'Hold out your palm and pull steadily. You are transferring stock, not conjuring.', unready: 'Your credit limit does not cover that working yet.', rankUp: 'Your line of credit has been raised. Draw wisely.', expel: 'Your account is closed and your bond forfeited.', twoHats: 'You stand on two competing rolls. This house does not share debtors.',
      rival: { spent: 'The orchard folk accuse us of parching their trees. We drew an advance against spring rain.' } } },
  { id: 'cold', name: 'The Cold Hearth', short: 'Cold Hearth', magic: true, color: 0xb8e8f8, seat: 'winterwatch', hall: true, way: 'elect', creed: { care: 1, safety: 0.6, duty: 0.4, glory: -0.5 }, titles: ['kindling', 'banked', 'ember keeper', 'Warden of the Hearth'], rivals: ['tar'], gift: ['hardy', 'gift', 'charm'], jobs: ['priest', 'innkeeper', 'herder'],
    blurb: 'Their workings draw heat straight from the caster. To survive the winter, the house sleeps in a shared row.',
    price: 'Body warmth. Sleeping apart is forbidden, because nobody wakes alone from a deep working.',
    wrong: 'Someone always takes the cold end of the bench, and it is rarely the elders.',
    say: {
      master: ['Step inside and latch the door behind you. Keep the draft out first.', 'You need not like everyone in the row, yet you share your blanket all the same.', 'Affection is optional here. Sharing warmth through the night is not.'],
      pupil: ['I snore through half the night, and the bench still voted to keep me.', 'After my first frost working I lost feeling in my fingers, and two elders sat up rubbing my hands.', 'Someone has to take the outer blanket tonight, and after a hard drill it falls to the newest hands.'],
      member: ['Your hands run warm. Sit closer to the hearth if you plan to stay.', 'Take a bowl of broth before you turn in. You look chilled through.', 'There is space along the inner wall if you do not mind crowded elbows.'],
      ask: 'We do not take oaths on paper. We see how a person shares shelter.', test: 'Spend a full night under our roof. Stay through the dark hours without hoarding warmth.', passed: 'You shared the bench fairly until dawn. Welcome to the hearth.', reject: 'Not this winter, friend.',
      teach: 'Give me your hand. When the chill reaches your wrist, hold steady and breathe.', unready: 'Wait until your blood runs steadier, or you will not thaw out.', rankUp: 'You have earned the middle of the row. Use the warmth for the whole house.', expel: 'Take your cloak and go. You broke the rule that keeps us alive.', twoHats: 'You have been keeping another house warm while taking from ours.',
      rival: { tar: 'The Tariff hires our castouts as night watchmen because they do not ask for firewood.' } } },
  { id: 'spent', name: 'The Orchard of Spent Years', short: 'the Spent', magic: true, color: 0xa8d860, seat: 'brackenford', hall: true, way: 'named', creed: { care: 0.8, tradition: 0.7, truth: 0.3, pleasure: -0.6 }, titles: ['seedling', 'graft', 'trunk', 'Eldest'], rivals: ['rain'], gift: ['gift', 'hardy', 'hands'], jobs: ['farmer', 'alchemist'],
    blurb: 'Living boughs answer anyone willing to pay in years off their own span.',
    price: 'Human years. A steady healer of forty can wear silver hair and crooked knuckles.',
    wrong: 'Poor members sell their springs to wealthy houses one blossom at a time.',
    say: {
      master: ['Take your time. Rushing a working only burns more years off your bones.', 'I have seen thirty six winters, though my knees count twice that.', 'A graft sets in its own season. Learn patience before you touch the bark.'],
      pupil: ['I traded a single month to mend a neighbour’s mule, and barely felt the pinch.', 'Eldest says to prune your haste before you ever take a knife to a branch.', 'I raised a full hedge before noon and found grey in my hair by supper.'],
      member: ['Good mild weather for letting grafts knit.', 'Every old tree in this row carries someone’s spent spring, so step gently.', 'You move quickly for this orchard. Try to slow your stride among the elders.'],
      ask: 'We only accept hands patient enough to leave a growing thing alone.', test: 'Carry this cutting to a distant shrine and let it drink sunlight there. Return it untouched.', passed: 'The shoot stayed green and you resisted forcing it. You belong in the rows.', reject: 'No. You would burn ten years away in your first month.',
      teach: 'Lay your palm flat against the bark and let a future season slip into the sap.', unready: 'You are still green wood. Wait another season.', rankUp: 'You have been grafted higher in the orchard. Expect the bark to ache.', expel: 'We prune dead wood to save the orchard. Leave the rows.', twoHats: 'No graft takes on two separate trunks. Choose one orchard.',
      rival: { rain: 'The Raincount stole a whole summer of water from our trees and gave us ink in return.' } } },
  { id: 'stair', name: 'The Second Stair', short: 'Second Stair', magic: false, color: 0xd8704a, seat: 'second-stair', way: 'wisest', creed: { justice: 0.8, duty: 0.6, safety: 0.3, glory: -0.7, power: -0.4 }, titles: ['step', 'threshold', 'doorpost', 'the Lintel'], rivals: ['pal', 'tar'], gift: ['hardy', 'might', 'grace'], jobs: ['warrior', 'guard', 'priest'],
    blurb: 'No member strikes first. Every stance begins only after the enemy commits.',
    price: 'Forbearance. Waiting to be struck can cost the lives of people standing behind you.',
    wrong: 'Tallow Ford burned while a master of the Stair waited on the bank for the first blow.',
    say: {
      master: ['Strike when you are ready.', 'Rashness exposes the ribs. Wait for the other blade to commit, then answer.', 'I have erred once through patience, and ten times through haste.'],
      pupil: ['I flinched on the second feint, and the Lintel caught it before my heel settled.', 'My forearms are black with bruises from holding guard, and I earned every mark.', 'Rowdies in the Rest call us cowards until they try to break our threshold.'],
      member: ['Watch your footing and keep your hands still.', 'The threshold holds firm while the guard stays patient.', 'You carry your shoulders like someone eager to lunge first.'],
      ask: 'Can you hold your hand when steel comes at your face? Everyone claims they can until the first blow.', test: 'Stand before one of my disciples and take three clean strikes without answering. Keep your nerve.', passed: 'Three blows taken, and your hand stayed off the hilt. You may enter.', reject: 'You moved first. Take your haste elsewhere.',
      teach: 'Strike me cleanly. Good. Now watch where your own reach left you open.', unready: 'You are still too eager to finish the exchange.', rankUp: 'You have earned the next step up the stair.', expel: 'You struck first without cause. Leave our steps and do not return.', twoHats: 'You answer to another master. Does that house teach restraint?',
      rival: { pal: 'The Palimpsest scribes washed a page from our account of Tallow Ford, and claim no memory of it.', tar: 'The Tariff took coin to hold the opposite bank at Tallow Ford while houses burned.' } } },
  { id: 'yoke', name: 'The Yoke', short: 'the Yoke', magic: false, color: 0xe0b860, seat: 'tollens-rest', hall: true, way: 'named', creed: { duty: 0.8, care: 0.5, tradition: 0.5, freedom: -0.7 }, titles: ['single', 'paired', 'old pair', 'Yokemaster'], rivals: ['low'], gift: ['grace', 'might', 'charm'], jobs: ['warrior', 'guard', 'porter'],
    blurb: 'Soldiers bound to fight strictly in pairs. A lone blade has no standing in their hall.',
    price: 'Your partner’s life. If one falls, the survivor lays down arms for good.',
    wrong: 'The sharpest duellist in the Rest has been barred from the floor since spring.',
    say: {
      master: ['We greet you. Where is your partner?', 'A lone fighter always leaves a blind back. Paired steel covers every angle.', 'We assign your partner at initiation. Protest if you wish, though the harness stands.'],
      pupil: ['My partner and I quarrelled all morning, yet on the mats we still cover each other’s flank.', 'She steps left on the third count, so I step left with her.', 'We drill the turn until both pairs move like one shield wall.'],
      member: ['Good day to you. Watch your left side.', 'Where is the partner who walks with you?', 'A pair watches every blind side.'],
      ask: 'One fighter cannot enter the Yoke alone. We only hear pairs.', test: 'Return with someone sworn to stand at your shoulder in earnest.', passed: 'Two voices, one oath. You are ready to take the harness.', reject: 'We do not enlist lone blades.',
      teach: 'Shoulder to shoulder. Feel where your partner shifts weight before the blow lands.', unready: 'You still fight as if nobody stands beside you.', rankUp: 'We count you among the old pairs of the hall.', expel: 'We have unhooked your harness. Leave the floor.', twoHats: 'Which half of your pair swore allegiance elsewhere?',
      rival: { low: 'The Low School hunts like stray dogs and scatters home to separate fires.' } } },
  { id: 'low', name: 'The Low School', short: 'Low School', magic: false, color: 0xc89858, seat: 'antler-lodge', way: 'strongest', creed: { freedom: 0.9, novelty: 0.3, craft: 0.3, tradition: 0.3, power: -0.2 }, titles: ['pup', 'yearling', 'grown', 'Old One'], rivals: ['yoke'], gift: ['grace', 'hardy', 'might'], jobs: ['hunter', 'herder'],
    blurb: 'Trackers who study wild beasts in the brush, taking wounds to learn how predators turn and strike.',
    price: 'You may never slay the beast kind that taught you. Some disciples stay out in the timber for good.',
    wrong: 'Six bunks sit empty along the wall, and nobody speaks of where those pupils went.',
    say: {
      master: ['Keep your knees bent and stay quiet.', 'Boar charges straight, wolf circles wide, bear drops heavy. Watch the feet.', 'Stop talking. Your voice carries half a ridge away.'],
      pupil: ['Took a tusk graze learning the boar turn. Worth every stitch.', 'Three nights crouched in wet fern watching an elk herd. Now I know how they break cover.', 'Keep your shoulders loose and watch the wind on the grass.'],
      member: ['Keep downwind.', 'Wash the town smoke off your cloak before you walk the ridge.', 'Wind shifted behind us. Move quiet.'],
      ask: 'Want to learn?', test: 'Find a wild beast in the timber. Stalk close enough to meet its eyes without striking or fleeing.', passed: 'Good. You held your ground when it looked back.', reject: 'Too loud. Come back when you can walk quiet.',
      teach: 'Watch my knees, not my face. Beasts never look at your eyes first.', unready: 'You still stomp on your heels like a town guard.', rankUp: 'You move cleaner in the brush now. Take your place.', expel: 'You slew a teacher in cold blood. Leave the ridge.', twoHats: 'You carry another lodge’s scent. Pick one.',
      rival: { yoke: 'Paired town soldiers. One trips, both go down.' } } },
  { id: 'tar', name: 'The Honest Tariff', short: 'the Tariff', magic: false, color: 0xd8c040, seat: 'saltmere', hall: true, way: 'richest', creed: { pleasure: 0.6, power: 0.5, freedom: 0.4, craft: 0.3, duty: -0.3 }, titles: ['hireling', 'journeyman', 'contractor', 'the Rate'], rivals: ['cold', 'stair'], gift: ['cunning', 'might', 'charm'], jobs: ['warrior', 'merchant', 'porter', 'guard'],
    blurb: 'A martial guild that sells every strike and guard shift by posted contract.',
    price: 'Coin. Every lesson, favour, and blade swing carries an exact fee.',
    wrong: 'Contractors have taken retainers from both sides of the same feud and billed both houses.',
    say: {
      master: ['Rates are posted by the door. Sentiment costs extra.', 'Any sword offered for free belongs to someone else’s payroll.', 'We never break a signed contract, though we read every clause carefully.'],
      pupil: ['My first retainer paid in salted pork, and the clerk weighed every pound for the house cut.', 'Guarding a gate is one rate, breaking a blockade is double.', 'I still owe the master eleven crowns from the contract where I misread clause four.'],
      member: ['Buying protection or browsing?', 'State the job and the fee. Grudges cost extra.', 'You carry good steel to be working without a retainer.'],
      ask: 'Membership starts when you prove you can collect what is owed.', test: 'An overdue account sits in town. Collect the balance by whatever means keep the ledger clean.', passed: 'Paid in full with clean ink. Welcome to the guild.', reject: 'We do not carry unprofitable apprentices.',
      teach: 'Pay attention. Practical demonstrations count toward your tuition bill.', unready: 'That technique sits above your current pay grade.', rankUp: 'Your day rate just climbed. Clients will pay more for your blade.', expel: 'Your retainer is void under clause four. Hand back the badge.', twoHats: 'You signed an outside retainer without clearing it through our clerk.',
      rival: { cold: 'Soft hearted fools who work all winter for shelter.', stair: 'They still blame us for Tallow Ford. We were paid to hold one bank, and we held it.' } } },
];
export const SCHOOL = Object.fromEntries(SCHOOLS.map((s) => [s.id, s])) as Record<Sid, SchoolDef>;
