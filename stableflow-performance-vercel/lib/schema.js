// Every tab the app uses. api/setup.js creates what is missing and only ADDS
// missing headers. It never deletes or rewrites your data.
export const SCHEMA = {
  Roster:      ["Name","Role","Department","Tier","Direct Lead","Email","Active","Added","Access"],
  Settings:    ["Key","Value"],
  Cycles:      ["Quarter","Status","Opens","Deadline","ClosedAt","PublishedAt"],
  Assignments: ["ID","Quarter","Reviewer","ReviewerEmail","Reviewee","RevieweeEmail","Relationship","Status","SubmittedAt"],
  Drafts:      ["AssignmentID","ReviewerEmail","Data","UpdatedAt"],
  Submissions: ["ID","Quarter","AssignmentID","ReviewerEmail","RevieweeEmail","Relationship","Scores","Average","Strengths","Growth","Recommendation","CultureFit","Verdict","SubmittedAt"],
  Goals:       ["Quarter","Email","Assigned","Completed","InProgress","Source","Status","VerifiedBy","Note","UpdatedAt"],
  Calibration: ["Quarter","Email","Self","Peer","Manager","Reports","Goals","Raw","Adjustment","Reason","Final","Rating","Status","PeerCount"],
  Challenges:  ["ID","Quarter","Email","Section","Reason","Status","HRNote","CreatedAt","ResolvedAt"],
  AuthCodes:   ["Email","CodeHash","ExpiresAt","Attempts","Used","CreatedAt"],
  AuditLog:    ["Time","Actor","Action","Detail"],
  Profiles:    ["Email","Phone","Location","Bio","Thumb","AvatarVer","BannerVer","UpdatedAt"],
  Media:       ["Key","Data","UpdatedAt"]
};
