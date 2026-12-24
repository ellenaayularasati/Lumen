import { suggestFrom } from "./majors";

/**
 * Common job titles, including student and part-time jobs, used to suggest names as people type
 * their job. Typing is still free: anything not on this list is fine, e.g. "Barista at a café".
 */
export const JOBS = [
  "Account Executive", "Account Manager", "Accountant", "Accounts Assistant", "Actor", "Actuary",
  "Administrative Assistant", "Animator", "Architect", "Art Director", "Artist", "Audit Associate",
  "Bank Teller", "Barista", "Bartender", "Bookkeeper", "Brand Manager", "Business Analyst",
  "Business Development Representative", "Café Assistant", "Call Centre Agent", "Care Worker", "Carpenter",
  "Cashier", "Chef", "Chemist", "Civil Engineer", "Civil Servant", "Classroom Assistant", "Cleaner",
  "Clinical Research Associate", "Coach", "Community Manager", "Compliance Officer", "Construction Worker",
  "Consultant", "Content Creator", "Content Writer", "Copywriter", "Counsellor", "Courier",
  "Customer Service Representative", "Customer Success Manager", "Cybersecurity Analyst",
  "Data Analyst", "Data Engineer", "Data Scientist", "Delivery Driver", "Dental Assistant", "Dentist",
  "Designer", "DevOps Engineer", "Dietitian", "Digital Marketing Executive", "Doctor", "Driver",
  "E-commerce Assistant", "Editor", "Electrical Engineer", "Electrician", "Engineer",
  "Environmental Consultant", "Event Coordinator", "Event Manager", "Executive Assistant",
  "Fashion Designer", "Field Technician", "Financial Advisor", "Financial Analyst", "Fitness Instructor",
  "Flight Attendant", "Food Server", "Freelancer", "Front Desk Receptionist", "Fundraiser",
  "Game Designer", "Game Developer", "Graduate Trainee", "Graphic Designer", "Hairdresser",
  "Healthcare Assistant", "Hotel Receptionist", "HR Assistant", "HR Manager", "Illustrator",
  "Insurance Agent", "Interior Designer", "Intern", "Investment Analyst", "IT Support Technician",
  "Journalist", "Kitchen Assistant", "Laboratory Technician", "Lawyer", "Lecturer", "Legal Assistant",
  "Librarian", "Lifeguard", "Logistics Coordinator", "Machine Learning Engineer", "Management Consultant",
  "Marketing Assistant", "Marketing Coordinator", "Marketing Manager", "Mechanic", "Mechanical Engineer",
  "Medical Assistant", "Merchandiser", "Midwife", "Musician", "Nanny", "Nurse", "Nutritionist",
  "Occupational Therapist", "Office Manager", "Operations Analyst", "Operations Manager", "Paralegal",
  "Personal Trainer", "Pharmacist", "Pharmacy Assistant", "Photographer", "Physiotherapist", "Pilot",
  "Plumber", "Police Officer", "Policy Analyst", "Product Designer", "Product Manager", "Producer",
  "Project Coordinator", "Project Manager", "Property Agent", "Psychologist", "Public Relations Officer",
  "Purchasing Assistant", "Quality Assurance Tester", "Quantity Surveyor", "Real Estate Agent",
  "Receptionist", "Recruiter", "Research Assistant", "Researcher", "Restaurant Manager",
  "Retail Assistant", "Sales Assistant", "Sales Associate", "Sales Executive", "Sales Manager",
  "Scientist", "Security Guard", "Social Media Manager", "Social Worker", "Software Developer",
  "Software Engineer", "Software Tester", "Solicitor", "Sound Engineer", "Speech Therapist",
  "Store Manager", "Supply Chain Analyst", "Support Worker", "Surveyor", "Systems Administrator",
  "Tax Associate", "Teacher", "Teaching Assistant", "Technical Writer", "Tour Guide", "Translator",
  "Tutor", "UX Designer", "UX Researcher", "Veterinarian", "Veterinary Nurse", "Video Editor",
  "Videographer", "Virtual Assistant", "Volunteer Coordinator", "Waiter", "Warehouse Operative",
  "Web Designer", "Web Developer", "Writer", "Youth Worker",
] as const;

export function suggestJobs(typed: string, limit = 8): string[] {
  return suggestFrom(JOBS, typed, limit);
}
