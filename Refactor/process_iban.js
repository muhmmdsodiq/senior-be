async function insertIban(params, _id) {
  try {
    const ibanHistory = await IbanHistoryModel.create({
      candidate_id: _id,
      iban: params.iban,
      bic: params.bic,
      account_holder_name: params.account_holder_name,
      financial_support_first_name: params.name,
      financial_support_last_name: params.family_name,
    });
    await CandidateUtility.validateIbanBicCandidate(params.iban, params.bic);
    await IbanHistoryModel.updateOne(
      { _id: ibanHistory._id },
      { $set: { message: "success" } }
    );
  } catch (error) {
    await IbanHistoryModel.updateOne(
      { _id: ibanHistory._id },
      { $set: { message: error } }
    );

    throw new ApolloError(error);
  }
}

async function insertHistoryIban(payload) {
  try {
    await IbanHistoryUpdateModel.create(payload);
  } catch (error) {
    throw new ApolloError(error);
  }
}

async function processInsertIban(candidate_input, _id) {
  if (
    candidate_input.iban &&
    candidate_input.bic &&
    candidate_input.account_holder_name
  ) {
    await insertIban(candidate_input, _id);
  }

  if (candidate_input.parents && candidate_input.parents.length) {
    for (let parent of candidate_input.parents) {
      if (parent.iban && parent.bic && parent.account_holder_name) {
        await insertIban(parent, _id);
      }
    }
  }

  if (
    candidate_input.payment_supports &&
    candidate_input.payment_supports.length
  ) {
    for (let payment_support of candidate_input.payment_supports) {
      if (
        payment_support.iban &&
        payment_support.bic &&
        payment_support.account_holder_name
      ) {
        await insertIban(parent, _id);
      }
    }
  }
}

async function processUpdateIban(params) {
  const { candidate_input, candidateBeforeUpdate, userId, _id } = params;
  // *************** if iban in student is different from input
  if (
    (candidate_input.iban ||
      (!candidate_input.iban && candidate_input.iban === "")) &&
    candidateBeforeUpdate.iban &&
    candidateBeforeUpdate.iban !== candidate_input.iban
  ) {
    // *************** create iban history update
    const payload = {
      candidate_id: _id,
      iban: params.iban,
      iban_before_update: candidateBeforeUpdate.iban,
      user_who_update_id: userId,
    };
    await insertHistoryIban(payload);
  }

  // *************** if iban in payment supports is different from input, then set create history iban
  if (
    candidateBeforeUpdate.payment_supports &&
    candidateBeforeUpdate.payment_supports.length &&
    candidate_input &&
    candidate_input.payment_supports &&
    candidate_input.payment_supports.length
  ) {
    for (const paymentSupportBeforeUpdate of candidateBeforeUpdate.payment_supports) {
      // *************** check iban in payment support is different from input
      let paymentSupportIbanData = candidate_input.payment_supports.find(
        (payment_support) =>
          String(paymentSupportBeforeUpdate._id) ===
            String(payment_support._id) &&
          paymentSupportBeforeUpdate.iban &&
          payment_support.iban !== paymentSupportBeforeUpdate.iban
      );

      // *************** if iban is different
      if (paymentSupportIbanData) {
        // *************** create iban history update
        const payload = {
          candidate_id: _id,
          iban: paymentSupportIbanData.iban,
          iban_before_update: paymentSupportBeforeUpdate.iban,
          user_who_update_id: userId,
          financial_support_first_name: paymentSupportIbanData.name,
          financial_support_last_name: paymentSupportIbanData.family_name,
        };
        await insertHistoryIban(payload);
      }
    }
  }

  // *************** if iban in payment supports is empty from input, create history iban deleted
  if (
    candidateBeforeUpdate &&
    candidateBeforeUpdate.parents &&
    candidateBeforeUpdate.parents.length &&
    candidate_input.parents &&
    candidate_input.parents.length
  ) {
    // *************** loop per parents before update
    for (const parentBeforeUpdate of candidateBeforeUpdate.parents) {
      // *************** check if iban parents is different from input
      let parentIbanData = candidate_input.parents.find(
        (parent) =>
          String(parentBeforeUpdate._id) === String(parent._id) &&
          parentBeforeUpdate.iban &&
          parent.iban !== parentBeforeUpdate.iban
      );

      // *************** if parent data iban different
      if (parentIbanData) {
        // *************** create iban history update
        const payload = {
          candidate_id: _id,
          iban: parentIbanData.iban,
          iban_before_update: parentBeforeUpdate.iban,
          user_who_update_id: userId,
          financial_support_first_name: parentIbanData.name,
          financial_support_last_name: parentIbanData.family_name,
        };
        await insertHistoryIban(payload);
      }
    }
  }
}
