/**
 * Demo project 0: a bakery website. Pasted in two steps, like a real project.
 * After the first paste the engine reads 3 of 8; after the client's reply, 4 of 8.
 */
export const DEMO_CLIENT = "Rohan Mehta";
export const DEMO_ME = "Priya";

export const DEMO_FIRST_PASTE = `[13/12/2025, 10:15:30] Rohan Mehta: Hi Priya! I run Rohan's Bakery in Pune and need a website. Something modern and clean, nothing too heavy.
[13/12/2025, 10:16:02] Rohan Mehta: Pages: Home, Menu, About and Contact. I want customers to be able to order cakes online and pay by UPI.
[13/12/2025, 10:17:45] Rohan Mehta: I'll send the cake photos and the logo. You can write the text, I'm not good at that.
[13/12/2025, 10:19:10] Rohan Mehta: We need it ASAP, festival season is coming. Budget is flexible, nothing too expensive.
[13/12/2025, 10:19:58] Rohan Mehta: You can reach me on 98765 43210 or rohan@rohansbakery.in`;

export const DEMO_REPLY_PASTE = `[15/12/2025, 18:02:11] Priya: Thanks Rohan! Two quick things: by what date should it be live, and what budget do you have in mind?
[15/12/2025, 18:40:37] Rohan Mehta: Let's aim for 15 Jan. Budget is around 40-50k.`;

export const DEMO_ROLES = { [DEMO_CLIENT]: "client", [DEMO_ME]: "me" } as const;
