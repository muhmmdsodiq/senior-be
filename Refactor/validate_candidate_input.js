const validateCandidateInput = (candidate_input, oldCandidate) => {
  let oldSelectedPaymentPlanData = JSON.parse(
    JSON.stringify(oldCandidate.selected_payment_plan)
  );
  oldSelectedPaymentPlanData.payment_date =
    oldSelectedPaymentPlanData.payment_date.map((term) => {
      delete term._id;
      return term;
    });

  if (candidate_input.school) {
    candidate_input.school = String(candidate_input.school).toUpperCase();
  }
  if (candidate_input.campus) {
    candidate_input.campus = String(candidate_input.campus).toUpperCase();
  }

  if (candidate_input.civility) {
    if (candidate_input.civility === "neutral") {
      candidate_input.sex = "N";
    } else {
      candidate_input.sex = candidate_input.civility === "MR" ? "M" : "F";
    }
  }

  if (candidate_input.tag_ids === null) {
    candidate_input.tag_ids = [];
  }

  if (
    candidate_input.legal_representative &&
    !candidate_input.legal_representative.civility &&
    candidate_input.legal_representative.parental_link
  ) {
    const relations = ["father", "grandfather", "uncle"];
    const parentalLink =
      candidate_input.legal_representative &&
      candidate_input.legal_representative.parental_link
        ? candidate_input.legal_representative.parental_link
        : "";
    candidate_input.legal_representative.civility =
      parentalLink === "other"
        ? ""
        : relations.includes(parentalLink)
        ? "MR"
        : "MRS";
  }

  // ******************* make last name legal representative to uppercase
  if (
    candidate_input.legal_representative &&
    candidate_input.legal_representative.last_name
  ) {
    candidate_input.legal_representative.last_name =
      candidate_input.legal_representative.last_name.toUpperCase();
  }

  //failsafe if candidate finance no set up yet on form filling
  if (
    !candidate_input.finance &&
    !oldCandidate.finance &&
    oldCandidate.selected_payment_plan &&
    oldCandidate.selected_payment_plan.payment_mode_id
  ) {
    if (
      (candidate_input.payment_supports &&
        candidate_input.payment_supports.length) ||
      (oldCandidate.payment_supports && oldCandidate.payment_supports.length)
    ) {
      candidate_input.finance = "family";
    } else {
      candidate_input.finance = "my_self";
    }
  }

  if (
    candidate_input.legal_representative &&
    !candidate_input.legal_representative.unique_id
  ) {
    candidate_input.legal_representative.unique_id =
      oldCandidate.legal_representative &&
      oldCandidate.legal_representative.unique_id
        ? oldCandidate.legal_representative.unique_id
        : common.create_UUID();
  }

  if (
    candidate_input &&
    oldSelectedPaymentPlanData &&
    oldSelectedPaymentPlanData.total_amount &&
    oldSelectedPaymentPlanData.total_amount > 0 &&
    candidate_input.selected_payment_plan &&
    typeof oldSelectedPaymentPlanData === "object" &&
    typeof candidate_input.selected_payment_plan === "object"
  ) {
    for (const [key, value] of Object.entries(
      candidate_input.selected_payment_plan
    )) {
      if (
        String(candidate_input.selected_payment_plan[key]) !==
        String(oldSelectedPaymentPlanData[key])
      ) {
        throw new ApolloError("payment plan is already selected!");
      }
    }
  }

  if (
    candidate_input.payment_method &&
    ["check", "transfer"].includes(candidate_input.payment_method) &&
    oldCandidate.payment &&
    oldCandidate.payment === "not_authorized"
  ) {
    candidate_input.payment = "not_done";
  }

  if (
    oldCandidate.payment === "done" &&
    candidate_input.payment === "pending"
  ) {
    candidate_input.payment = oldCandidate.payment;
  }

  if (
    candidate_input.payment_method &&
    oldCandidate.payment_method === candidate_input.payment_method
  ) {
    candidate_input.payment = oldCandidate.payment;
  }

  candidate_input.oldSelectedPaymentPlanData = oldSelectedPaymentPlanData;
  return candidate_input;
};
