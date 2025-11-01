async function validateAdmissionStep(oldCandidate, candidate_input) {
  if (!oldCandidate.admission_process_id) {
    if (
      is_from_admission_form ||
      (candidate_input.payment_method &&
        candidate_input.payment_method !== oldCandidate.payment_method)
    ) {
      await CandidateUtility.validateCandidateInput(
        candidate_input,
        oldCandidate
      );

      if (
        [
          "registered",
          "engaged",
          "resigned_after_engaged",
          "resigned_after_registered",
        ].includes(oldCandidate.candidate_admission_status)
      ) {
        const current_step = await CandidateUtility.getCandidateCurrentStep(
          oldCandidate
        );
        if (
          !candidate_input.payment_method &&
          current_step !== "down_payment"
        ) {
          throw new ApolloError(
            "Cannot edit data, candidate already signed school contract!"
          );
        }
      }
    }
  }
}

async function updateAdmission(oldCandidate, candidate_input) {
  // To update candidate status, and validation on readmission assignment table
  if (
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "registered" &&
      candidate_input.candidate_admission_status === "resigned") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "registered" &&
      candidate_input.candidate_admission_status ===
        "resigned_after_engaged") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "registered" &&
      candidate_input.candidate_admission_status ===
        "resigned_after_registered") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "registered" &&
      candidate_input.candidate_admission_status === "no_show") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "registered" &&
      candidate_input.candidate_admission_status ===
        "resignation_missing_prerequisites") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "registered" &&
      candidate_input.candidate_admission_status ===
        "resign_after_school_begins") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "registered" &&
      candidate_input.candidate_admission_status === "report_inscription")
  ) {
    const candidateFound = await CandidateModel.findById(oldCandidate._id)
      .select("student_id")
      .lean();
    const otherCandidateSameStudent = await CandidateModel.find({
      student_id: candidateFound.student_id,
    })
      .select("_id")
      .lean();

    let candidateIds = [];
    if (otherCandidateSameStudent.length === 0) {
      candidateIds.push(oldCandidate._id);
    } else {
      otherCandidateSameStudent.map((candidateId) =>
        candidateIds.push(candidateId._id)
      );
    }

    await CandidateModel.updateMany(
      { _id: { $in: candidateIds }, readmission_status: "assignment_table" },
      {
        $set: {
          is_student_resigned: true,
        },
      }
    );
  }

  if (
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "resigned" &&
      candidate_input.candidate_admission_status === "registered") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "resigned_after_engaged" &&
      candidate_input.candidate_admission_status === "registered") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "resigned_after_registered" &&
      candidate_input.candidate_admission_status === "registered") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "no_show" &&
      candidate_input.candidate_admission_status === "registered") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status ===
        "resignation_missing_prerequisites" &&
      candidate_input.candidate_admission_status === "registered") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status ===
        "resign_after_school_begins" &&
      candidate_input.candidate_admission_status === "registered") ||
    (candidate_input.candidate_admission_status &&
      oldCandidate.candidate_admission_status === "report_inscription" &&
      candidate_input.candidate_admission_status === "registered")
  ) {
    const candidateFound = await CandidateModel.findById(oldCandidate._id)
      .select("student_id")
      .lean();
    const otherCandidateSameStudent = await CandidateModel.find({
      student_id: candidateFound.student_id,
    })
      .select("_id")
      .lean();

    let candidateIds = [];
    if (otherCandidateSameStudent.length === 0) {
      candidateIds.push(oldCandidate._id);
    } else {
      otherCandidateSameStudent.map((candidateId) =>
        candidateIds.push(candidateId._id)
      );
    }

    await CandidateModel.updateMany(
      { _id: { $in: candidateIds }, readmission_status: "assignment_table" },
      {
        $set: {
          is_student_resigned: false,
        },
      }
    );
  }

  const typeOfFormation = await TypeOfFormationModel.findById(
    oldCandidate.type_of_formation_id
  );
  const continuousTypeOfFormation = [
    "continuous",
    "continuous_total_funding",
    "continuous_partial_funding",
    "continuous_personal_funding",
    "continuous_contract_pro",
  ];
  let admissionProcess = null;

  if (oldCandidate.admission_process_id) {
    // admissionProcess = await StudentAdmissionProcessModel.findById(oldCandidate.admission_process_id)
    admissionProcess = await FormProcessModel.findById(
      oldCandidate.admission_process_id
    )
      .populate([
        {
          path: "steps form_builder_id",
          populate: {
            path: "steps",
          },
        },
        {
          path: "candidate_id",
          populate: {
            path: "continuous_formation_manager_id",
          },
        },
      ])
      .exec();
    // handle input payment_method cash to update step down payment mode
    if (candidate_input.payment_method === "cash") {
      if (
        admissionProcess &&
        admissionProcess.steps &&
        admissionProcess.steps.length
      ) {
        const downPaymentStep = admissionProcess.steps.find(
          (step) => step.step_type === "down_payment_mode"
        );
        if (downPaymentStep) {
          // await StudentAdmissionProcessStepModel.findByIdAndUpdate(downPaymentStep._id, { $set: { step_status: 'accept' } });
          await FormProcessStepModel.findByIdAndUpdate(downPaymentStep._id, {
            $set: { step_status: "accept" },
          });
          await CandidateUtility.updateCandidateAdmissionStatusFromAdmissionProcessStep(
            _id,
            downPaymentStep._id,
            context.userId,
            lang
          );
          await StudentAdmissionProcessUtilities.validateStatusStepFinalMessage(
            admissionProcess._id
          );
        }
      }
    }
  }

  // process to accept step down_payment_mode
  // Accept step down_payment_mode if FE send payment 'no_down_payment'
  if (
    (typeOfFormation &&
      (continuousTypeOfFormation.includes(typeOfFormation.type_of_formation) ||
        oldCandidate.readmission_status === "readmission_table") &&
      candidate_input.payment_method &&
      candidate_input.payment_method !== oldCandidate.payment_method &&
      !["credit_card", "sepa", "transfer", "check", "bank"].includes(
        candidate_input.payment_method
      )) ||
    candidate_input.payment === "no_down_payment"
  ) {
    if (
      admissionProcess &&
      admissionProcess.steps &&
      admissionProcess.steps.length
    ) {
      const downPaymentStep = admissionProcess.steps.find(
        (step) => step.step_type === "down_payment_mode"
      );
      if (downPaymentStep) {
        // await StudentAdmissionProcessStepModel.findByIdAndUpdate(downPaymentStep._id, { $set: { step_status: 'accept' } });
        await FormProcessStepModel.findByIdAndUpdate(downPaymentStep._id, {
          $set: { step_status: "accept" },
        });
        await CandidateUtility.updateCandidateAdmissionStatusFromAdmissionProcessStep(
          _id,
          downPaymentStep._id,
          context.userId,
          lang
        );
        // ******************* process candidate to register if its type FI
        if (typeOfFormation.type_of_formation === "classic") {
          await CandidateUtility.proceedRegisteredStudent(_id, lang);
        }
      }
    }
  }

  // process to accept step campus_validation
  if (
    typeOfFormation &&
    (continuousTypeOfFormation.includes(typeOfFormation.type_of_formation) ||
      oldCandidate.readmission_status === "readmission_table") &&
    candidate_input.program_confirmed &&
    candidate_input.program_confirmed === "done"
  ) {
    if (
      admissionProcess &&
      admissionProcess.steps &&
      admissionProcess.steps.length
    ) {
      const campusStep = admissionProcess.steps.find(
        (step) => step.step_type === "campus_validation"
      );
      if (campusStep) {
        // await StudentAdmissionProcessStepModel.findByIdAndUpdate(campusStep._id, { $set: { step_status: 'accept' } });
        await FormProcessStepModel.findByIdAndUpdate(campusStep._id, {
          $set: { step_status: "accept" },
        });
        await CandidateUtility.updateCandidateAdmissionStatusFromAdmissionProcessStep(
          _id,
          campusStep._id,
          context.userId,
          lang
        );
      }
    }
  }

  // process to accept step school contract
  if (
    typeOfFormation &&
    (continuousTypeOfFormation.includes(typeOfFormation.type_of_formation) ||
      oldCandidate.readmission_status === "readmission_table") &&
    candidate_input.signature &&
    candidate_input.signature === "done"
  ) {
    if (
      admissionProcess &&
      admissionProcess.steps &&
      admissionProcess.steps.length
    ) {
      const summaryStep = admissionProcess.steps.find(
        (step) => step.step_type === "summary"
      );
      if (summaryStep) {
        // await StudentAdmissionProcessStepModel.findByIdAndUpdate(summaryStep._id, { $set: { step_status: 'accept' } }, { new: true });
        await FormProcessStepModel.findByIdAndUpdate(
          summaryStep._id,
          { $set: { step_status: "accept" } },
          { new: true }
        );
        await CandidateUtility.updateCandidateAdmissionStatusFromAdmissionProcessStep(
          _id,
          summaryStep._id,
          context.userId,
          lang
        );
        await FormProcessModel.findByIdAndUpdate(
          oldCandidate.admission_process_id,
          {
            $set: {
              signature_date: {
                date: nowTime.format("DD/MM/YYYY"),
                time: nowTime.format("HH:mm"),
              },
            },
          }
        );

        candidate_input.candidate_sign_date = {
          date: nowTime.format("DD/MM/YYYY"),
          time: nowTime.format("HH:mm"),
        };
        // Update Candidate summaryStep
        const summarySchoolPdf =
          await StudentAdmissionProcessUtility.generatePDFStep(
            _id,
            summaryStep._id,
            lang
          );
        candidate_input.school_contract_pdf_link = summarySchoolPdf;
      }
    }
  }
}
