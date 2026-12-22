import type { CareerResults, Profile } from "./schemas";

// Fictional sample data for "See a sample first". Always shown with a
// "Sample data" banner; never presented as the participant's own results.

export const SAMPLE_PROFILE: Profile = {
  interests: [
    { value: "Coming up with ideas for events", evidence: "Enjoyed planning a welcome night for a university club", confidence: "high" },
    { value: "Bringing people together", evidence: "Said the best part was seeing strangers become friends", confidence: "high" },
  ],
  strengths: [
    { value: "Explaining things simply", evidence: "Friends ask for help making sense of course material", confidence: "medium" },
    { value: "Staying calm when plans change", evidence: "Described re-planning the event when the venue fell through", confidence: "medium" },
  ],
  experience: [
    { value: "Organised a 120-person club event", evidence: "Led a team of five volunteers over three weeks", confidence: "high" },
    { value: "Designed posters and social posts", evidence: "Made the event's promotional material", confidence: "medium" },
  ],
  dislikes: [
    { value: "Long stretches of solo, repetitive work", evidence: "Found data entry at a summer job draining", confidence: "high" },
  ],
  work_environment: [
    { value: "A small, friendly team", evidence: "Pictured working alongside a handful of people they know well", confidence: "medium" },
    { value: "A mix of desk time and being out and about", evidence: "Doesn't want to sit at a screen all day", confidence: "medium" },
  ],
  values: [
    { value: "Seeing a visible effect on people", evidence: "Wants to know the work made someone's day better", confidence: "high" },
    { value: "Room to be creative", evidence: "Wants to keep coming up with ideas", confidence: "medium" },
  ],
  financial_priorities: [
    { value: "Would trade some pay for free time", evidence: "Chose the lower-paid job with more freedom, as long as the basics are covered", confidence: "medium" },
  ],
  sustainability: [
    { value: "Energised by deadlines with a clear goal", evidence: "Liked the final-week push before the event", confidence: "medium" },
    { value: "Drained by conflict that goes unresolved", evidence: "Found a volunteer disagreement hard to shake", confidence: "low" },
  ],
  life_vision: [
    { value: "Time for friends, family and travel", evidence: "Pictured evenings free and a few trips a year", confidence: "medium" },
    { value: "Known for something they built", evidence: "Would like to point at a project and say 'I made that happen'", confidence: "low" },
  ],
  constraints: [],
  unknowns: ["Which subjects or technical skills you've studied", "Where you'd like to live"],
  summary:
    "You light up when you're turning an idea into something people gather around, and you'd like work that keeps that creative, social spark without taking over your whole life.",
};

export const SAMPLE_RESULTS: CareerResults = {
  summary:
    "These suggestions lean on your enjoyment of creating experiences for people and your preference for teamwork and free time. Technical skills weren't discussed, so several skill ratings are left open.",
  disclaimer: "Exploratory guidance based on a made-up sample profile, not a validated assessment.",
  careers: [
    {
      title: "Event & Experience Producer",
      one_liner: "Plans and runs events, from the first idea to the day itself.",
      less_obvious: false,
      ratings: {
        interest: { level: "Strong", reason: "You enjoyed dreaming up and running a club event." },
        skills: { level: "Good", reason: "You've organised a 120-person event with a volunteer team." },
        values: { level: "Strong", reason: "You'd see the effect on people directly." },
        financial: { level: "Mixed", reason: "Evening and weekend work can cut into the free time you value; pay varies widely." },
        environment: { level: "Good", reason: "Small teams and a mix of desk and on-site work are common." },
        lifestyle: { level: "Mixed", reason: "Deadline pushes suit you, but busy seasons can be intense." },
        life_vision: { level: "Good", reason: "You could point at things you made happen." },
      },
      why_fit: ["It's close to something you've already done and loved.", "It mixes ideas with people."],
      evidence: ["Organised a welcome night for your club", "Liked the final-week push"],
      trade_offs: ["Irregular hours around events", "Things going wrong on the day is part of the job"],
      skills_to_explore: ["Budgeting", "Supplier negotiation", "Run-of-show planning"],
      next_steps: ["Volunteer to run one more event with a budget you manage", "Ask an event organiser how their week looks", "Read three entry-level job descriptions"],
      uncertainties: ["How you feel about regular evening and weekend work"],
    },
    {
      title: "Community Manager",
      one_liner: "Builds and looks after a group of members, customers or fans, online and in person.",
      less_obvious: false,
      ratings: {
        interest: { level: "Strong", reason: "You enjoy bringing people together." },
        skills: { level: "Good", reason: "You've led volunteers and made promotional content." },
        values: { level: "Good", reason: "You'd see people connect because of your work." },
        financial: { level: "Unknown", reason: "Pay depends heavily on the organisation; nothing was said about your needs beyond the basics." },
        environment: { level: "Good", reason: "Often small teams, though some roles are mostly online." },
        lifestyle: { level: "Good", reason: "Usually steadier hours than event work." },
        life_vision: { level: "Mixed", reason: "Less of a single thing to point at and say you built." },
      },
      why_fit: ["Human connection is the whole job.", "Your knack for explaining things helps."],
      evidence: ["Loved seeing strangers become friends", "Friends come to you for explanations"],
      trade_offs: ["Can involve handling complaints and conflict", "Some roles are screen-heavy"],
      skills_to_explore: ["Writing for an audience", "Moderation", "Basic analytics"],
      next_steps: ["Help run a student community or group chat for a term", "Interview someone in a community role"],
      uncertainties: ["How much unresolved conflict the role would involve"],
    },
    {
      title: "Learning Experience Designer",
      one_liner: "Designs courses, workshops and materials that help people learn.",
      less_obvious: true,
      ratings: {
        interest: { level: "Good", reason: "It's creative and people-focused, though less social day to day." },
        skills: { level: "Mixed", reason: "You explain things well, but haven't designed learning material yet." },
        values: { level: "Good", reason: "You'd help people understand things, with room for creativity." },
        financial: { level: "Unknown", reason: "No reliable pay information is available here." },
        environment: { level: "Mixed", reason: "More desk-based than you described wanting." },
        lifestyle: { level: "Good", reason: "Project deadlines with a clear goal, usually regular hours." },
        life_vision: { level: "Good", reason: "You'd build things you can point to." },
      },
      why_fit: ["Turns your talent for explaining into something you design.", "Projects have a clear finish line."],
      evidence: ["Friends ask you to make sense of course material", "You want room to be creative"],
      trade_offs: ["Stretches of solo screen work", "Feedback from learners can be slow to arrive"],
      skills_to_explore: ["Workshop design", "Storyboarding", "Simple authoring tools"],
      next_steps: ["Turn a topic you know into a 20-minute workshop for friends", "Look at three junior role descriptions"],
      uncertainties: ["Whether you'd enjoy the quieter design phase"],
    },
    {
      title: "Brand & Content Marketer",
      one_liner: "Creates campaigns, posts and stories that get people interested in something.",
      less_obvious: false,
      ratings: {
        interest: { level: "Good", reason: "Idea generation is central." },
        skills: { level: "Mixed", reason: "You've made posters and posts, at a small scale." },
        values: { level: "Mixed", reason: "The effect on people is less direct than you said you'd like." },
        financial: { level: "Unknown", reason: "Varies by employer and region." },
        environment: { level: "Good", reason: "Team-based, often collaborative." },
        lifestyle: { level: "Mixed", reason: "Campaign deadlines suit you; some workplaces expect long hours." },
        life_vision: { level: "Good", reason: "Campaigns are visible work you can point to." },
      },
      why_fit: ["Uses your creative side every day.", "Builds on the promotion you've already done."],
      evidence: ["Designed your event's posters and social posts"],
      trade_offs: ["Success is measured in numbers", "Can be screen-heavy"],
      skills_to_explore: ["Copywriting", "Design basics", "Reading campaign data"],
      next_steps: ["Run the social account for a club for a month", "Rewrite an advert you think is weak"],
      uncertainties: ["How you feel about work judged by metrics"],
    },
    {
      title: "Programme Coordinator (non-profit)",
      one_liner: "Keeps a community or charity programme running: people, schedules and budgets.",
      less_obvious: false,
      ratings: {
        interest: { level: "Good", reason: "People-centred and varied." },
        skills: { level: "Good", reason: "Your volunteer coordination carries over." },
        values: { level: "Strong", reason: "The effect on people is visible and direct." },
        financial: { level: "Mixed", reason: "You'd trade some pay for time, but how far is unclear." },
        environment: { level: "Strong", reason: "Small teams, out and about." },
        lifestyle: { level: "Good", reason: "Often regular hours with occasional busy periods." },
        life_vision: { level: "Good", reason: "Leaves room for life outside work." },
      },
      why_fit: ["Matches what you said makes work worthwhile.", "Fits the working day you described."],
      evidence: ["Want to know your work made someone's day better", "Prefer a small, friendly team"],
      trade_offs: ["Admin and reporting are part of it", "Resources can be tight"],
      skills_to_explore: ["Project planning", "Grant basics", "Volunteer management"],
      next_steps: ["Volunteer with a local programme for a few weeks", "Ask a coordinator what surprised them about the job"],
      uncertainties: ["How much repetitive admin you could tolerate"],
    },
    {
      title: "UX Researcher",
      one_liner: "Talks to people to learn what they need, so products can be designed better.",
      less_obvious: true,
      ratings: {
        interest: { level: "Mixed", reason: "People-focused, but more listening than gathering." },
        skills: { level: "Unknown", reason: "No research experience was discussed." },
        values: { level: "Good", reason: "Your work would improve things people use." },
        financial: { level: "Unknown", reason: "No reliable pay information is available here." },
        environment: { level: "Mixed", reason: "Team-based but mostly at a desk." },
        lifestyle: { level: "Good", reason: "Typically regular hours." },
        life_vision: { level: "Unknown", reason: "Not enough said to tell." },
      },
      why_fit: ["Curiosity about people is the core skill.", "Explaining findings simply matters a lot."],
      evidence: ["Friends ask you to explain things", "You enjoy understanding what people want"],
      trade_offs: ["Analysis can be slow, solo work", "Often needs extra training"],
      skills_to_explore: ["Interviewing", "Note synthesis", "Presenting findings"],
      next_steps: ["Interview two friends about an app they find frustrating and summarise it", "Watch an intro talk on user research"],
      uncertainties: ["Whether you'd enjoy the analysis side"],
    },
  ],
};
