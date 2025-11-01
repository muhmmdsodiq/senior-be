async function processPayment(oldCandidate, candidate_input) {
  if (
    candidate_input.finance &&
    oldCandidate.finance !== candidate_input.finance &&
    candidate_input.finance === "my_self"
  ) {
    // *************** is_save_identity_student are used in student card to not use iban validation when updating data in student card
    if (
      oldCandidate.method_of_payment === "sepa" &&
      !is_save_identity_student
    ) {
      if (
        !candidate_input.iban ||
        !candidate_input.bic ||
        !candidate_input.account_holder_name
      ) {
        throw new ApolloError("Answer of question is required");
      }
      const checkIban = await IbanHistoryModel.findOne({
        candidate_id: oldCandidate._id,
      })
        .sort({ _id: -1 })
        .lean();
      if (!checkIban || checkIban.message !== "success") {
        throw new ApolloError("IBAN not verified");
      }
    }
  }

  // *************** failsafe, empty parent if required data is null
  if (candidate_input.parents && candidate_input.parents.length) {
    const validParentsData = [];
    for (let i = 0; i < candidate_input.parents.length; i++) {
      // ******** separate valid and unvalid data
      if (
        candidate_input.parents[i].family_name &&
        candidate_input.parents[i].name &&
        candidate_input.parents[i].email
      ) {
        validParentsData.push(candidate_input.parents[i]);
      }
    }
    candidate_input.parents = validParentsData;
  }

  // *************** failsafe, empty payment support if required data is null
  if (
    candidate_input.payment_supports &&
    candidate_input.payment_supports.length
  ) {
    const validatedPaymentSupportsData = [];
    for (let i = 0; i < candidate_input.payment_supports.length; i++) {
      // ******** separate valid and unvalid data
      if (
        candidate_input.payment_supports[i].family_name &&
        candidate_input.payment_supports[i].name &&
        candidate_input.payment_supports[i].email
      ) {
        validatedPaymentSupportsData.push(candidate_input.payment_supports[i]);
      }
    }
    candidate_input.payment_supports = validatedPaymentSupportsData;
  }

  // ******************* Save history legal representative
  await CandidateUtility.SaveHistoryLegalRepresentative(
    candidate_input,
    _id,
    userId
  );

  //*********** When cvec_number or ine_number is updated from student card also update it to the cvec form to the cvec_number field and ine_number field of the question and field step
  if (candidate_input.cvec_number || candidate_input.ine_number) {
    if (candidate_input.cvec_number) {
      candidate_input.cvec_number = candidate_input.cvec_number.toUpperCase();
    }

    if (candidate_input.ine_number) {
      candidate_input.ine_number = candidate_input.ine_number.toUpperCase();
    }

    if (oldCandidate.cvec_form_process_id) {
      const cvevFormProcess = await FormProcessModel.findById(
        oldCandidate.cvec_form_process_id
      )
        .populate([
          { path: "steps", populate: [{ path: "segments.questions" }] },
        ])
        .lean();
      if (cvevFormProcess) {
        for (const step of cvevFormProcess.steps) {
          if (
            step.step_type === "question_and_field" &&
            step.step_status === "accept"
          ) {
            for (const segment of step.segments) {
              for (const question of segment.questions) {
                if (
                  question.field_type === "cvec_number" &&
                  question.answer.toLowerCase() !==
                    candidate_input.cvec_number.toLowerCase()
                ) {
                  await FormProcessQuestionModel.findByIdAndUpdate(
                    question._id,
                    {
                      $set: {
                        answer: candidate_input.cvec_number,
                      },
                    },
                    {
                      new: true,
                    }
                  );
                } else if (
                  question.field_type === "ine_number" &&
                  question.answer.toLowerCase() !==
                    candidate_input.ine_number.toLowerCase()
                ) {
                  await FormProcessQuestionModel.findByIdAndUpdate(
                    question._id,
                    {
                      $set: {
                        answer: candidate_input.ine_number,
                      },
                    },
                    {
                      new: true,
                    }
                  );
                }
              }
            }
          }
        }
      }
    } else {
      const formBuilderIds = await FormBuilderModel.distinct("_id", {
        status: "active",
        template_type: "one_time_form",
      });

      const cvecFormProcesses = await FormProcessModel.find({
        status: "active",
        candidate_id: oldCandidate._id,
        form_builder_id: { $in: formBuilderIds },
      })
        .populate([
          { path: "steps", populate: [{ path: "segments.questions" }] },
        ])
        .lean();

      if (cvecFormProcesses && cvecFormProcesses.length) {
        for (const cvecFormProcess of cvecFormProcesses) {
          for (const step of cvecFormProcess.steps) {
            if (
              step.step_type === "question_and_field" &&
              step.step_status === "accept"
            ) {
              for (const segment of step.segments) {
                for (const question of segment.questions) {
                  if (
                    question.field_type === "cvec_number" &&
                    question.answer.toLowerCase() !==
                      candidate_input.cvec_number.toLowerCase()
                  ) {
                    await FormProcessQuestionModel.findByIdAndUpdate(
                      question._id,
                      {
                        $set: {
                          answer: candidate_input.cvec_number,
                        },
                      },
                      {
                        new: true,
                      }
                    );
                  } else if (
                    question.field_type === "ine_number" &&
                    question.answer.toLowerCase() !==
                      candidate_input.ine_number.toLowerCase()
                  ) {
                    await FormProcessQuestionModel.findByIdAndUpdate(
                      question._id,
                      {
                        $set: {
                          answer: candidate_input.ine_number,
                        },
                      },
                      {
                        new: true,
                      }
                    );
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  const updatedCandidate = await CandidateModel.findByIdAndUpdate(
    _id,
    { $set: candidate_input },
    { new: true }
  );

  // process to accept step scholarship fee
  let oldSelectedPaymentPlan = oldCandidate.selected_payment_plan;
  oldSelectedPaymentPlan.payment_date = oldSelectedPaymentPlan.payment_date.map(
    (term) => {
      delete term._id;
      return term;
    }
  );

  let oldScholarshipStep;
  if (
    candidate_input.selected_payment_plan &&
    typeof candidate_input.selected_payment_plan === "object"
  ) {
    if (
      JSON.stringify(oldSelectedPaymentPlan) !==
      JSON.stringify(candidate_input.selected_payment_plan)
    ) {
      /** Admission FC/Re-Admission */
      if (
        typeOfFormation &&
        (continuousTypeOfFormation.includes(
          typeOfFormation.type_of_formation
        ) ||
          oldCandidate.readmission_status === "readmission_table")
      ) {
        if (
          admissionProcess &&
          admissionProcess.steps &&
          admissionProcess.steps.length
        ) {
          oldScholarshipStep = admissionProcess.steps.find(
            (step) => step.step_type === "scholarship_fee"
          );
          if (oldScholarshipStep) {
            await FormProcessStepModel.findByIdAndUpdate(
              oldScholarshipStep._id,
              { $set: { step_status: "accept" } },
              { new: true }
            );
            await CandidateUtility.updateCandidateAdmissionStatusFromAdmissionProcessStep(
              _id,
              oldScholarshipStep._id,
              context.userId,
              lang
            );
          }
        }
      }

      /** Admission FI */
      if (
        typeOfFormation &&
        typeOfFormation.type_of_formation === "classic" &&
        !oldCandidate.readmission_status
      ) {
        let updateFinance = false;
        for (const [key, value] of Object.entries(
          candidate_input.selected_payment_plan
        )) {
          if (
            String(candidate_input.selected_payment_plan[key]) !==
            String(oldSelectedPaymentPlanData[key])
          ) {
            updateFinance = true;
          }
        }

        if (updateFinance) {
          await CandidateUtility.updateCandidateBilling(
            oldCandidate,
            updatedCandidate,
            context.userId
          );
        }
      }
    }
  }
}
