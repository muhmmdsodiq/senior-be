async function sendNotif(oldCandidate, candidate_input) {
  // ************** add condition if candidate old email is different from input and candidate is registered
  if (
    oldCandidate &&
    oldCandidate.user_id &&
    oldCandidate.candidate_admission_status &&
    oldCandidate.candidate_admission_status === "registered" &&
    candidate_input &&
    ((oldCandidate.email &&
      candidate_input.email &&
      oldCandidate.email !== candidate_input.email) ||
      (!oldCandidate.email && candidate_input.email))
  ) {
    // ************** if different, then remove the recovery code in user
    await UserModel.updateOne(
      { _id: oldCandidate.user_id },
      {
        $set: {
          email: candidate_input.email,
          recovery_code: "",
        },
      },
      { new: true }
    );
    // ************** update candidate email so the notificatio can get user id based on new email instead of old email
    await CandidateModel.updateOne(
      { _id: oldCandidate._id },
      { $set: { email: candidate_input.email } }
    );

    // ************** send notif stud reg n1 for set the recovery code again
    await CandidateUtility.Send_STUD_REG_N1(oldCandidate._id, lang);
  }
}
