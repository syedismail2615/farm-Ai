(function () {
  "use strict";

  window.KisanContent = {
    services: [
      { title: "Crop health", description: "Organize observations and learn what details to share with a specialist.", icon: "leaf", color: "green", page: "diseases" },
      { title: "Pest management", description: "Explore safe prompts for observation and responsible identification.", icon: "bug", color: "amber", page: "pests" },
      { title: "Fertilizer basics", description: "Prepare questions about soil, crop stage, and nutrient planning.", icon: "flask", color: "blue", page: "fertilizer" },
      { title: "Government schemes", description: "Learn what to verify when looking for official local support.", icon: "landmark", color: "purple", page: "schemes" }
    ],
    questions: [
      { question: "What details should I note about crop symptoms?", category: "Crop health", icon: "leaf" },
      { question: "How can I prepare for a pest identification visit?", category: "Pest management", icon: "bug" },
      { question: "What should I ask before choosing a fertilizer?", category: "Soil & nutrients", icon: "flask" },
      { question: "How do I verify a government agriculture scheme?", category: "Public resources", icon: "landmark" },
      { question: "What information is useful for a soil test?", category: "Soil & nutrients", icon: "seed" },
      { question: "Who can help me identify an unfamiliar crop issue?", category: "Crop health", icon: "message" }
    ],
    diseases: [
      { title: "Leaf color changes", subtitle: "Observation prompt", icon: "leaf", color: "green", items: ["Note which leaves are affected and where symptoms first appeared.", "Record recent weather and any changes in routine.", "Share clear photos with a local crop specialist."] },
      { title: "Spots or marks", subtitle: "Observation prompt", icon: "search", color: "blue", items: ["Describe the shape, color, and approximate spread of the marks.", "Check whether stems or fruit also show changes.", "Avoid treating based on a photo alone."] },
      { title: "Wilting or drooping", subtitle: "Observation prompt", icon: "sun", color: "amber", items: ["Note when the change happens and whether the whole plant is affected.", "Check recent rain or irrigation conditions.", "Ask a local expert to help distinguish possible causes."] },
      { title: "Growth differences", subtitle: "Observation prompt", icon: "sprout", color: "purple", items: ["Compare affected and unaffected areas of the field.", "Record crop stage and when the difference was noticed.", "Seek local advice before changing inputs."] }
    ],
    pests: [
      { title: "Look closely first", subtitle: "Observation checklist", icon: "search", color: "green", items: ["Check a few plants from different parts of the field.", "Note visible insects, eggs, or feeding marks without disturbing them.", "Photograph the plant and surrounding area for identification."] },
      { title: "Track what you see", subtitle: "Record keeping", icon: "history", color: "blue", items: ["Write down the date and field location.", "Record whether the observation is spreading or changing.", "Keep notes to share with an extension professional."] },
      { title: "Consider the whole field", subtitle: "Prevention prompt", icon: "seed", color: "amber", items: ["Observe field edges as well as the center.", "Note nearby plants and recent field activity.", "Ask about locally appropriate integrated approaches."] },
      { title: "Use inputs responsibly", subtitle: "Safety reminder", icon: "shield", color: "purple", items: ["Confirm the pest identity before considering any treatment.", "Follow local regulations and product labels if advised.", "Ask a qualified professional about protective measures."] }
    ],
    fertilizer: [
      { title: "Start with a soil test", subtitle: "Planning checklist", icon: "flask", color: "blue", items: ["Ask a local extension office where to get a soil test.", "Keep the sample and field location details available.", "Use results with local crop-specific guidance."] },
      { title: "Know your crop stage", subtitle: "Planning prompt", icon: "sprout", color: "green", items: ["Note what is currently growing in the field.", "Record the crop stage and planting information.", "Discuss timing with a qualified local adviser."] },
      { title: "Review the field history", subtitle: "Record keeping", icon: "history", color: "purple", items: ["Gather prior soil test results if available.", "Note previous crops and inputs used.", "Share field history when seeking a recommendation."] },
      { title: "Check before applying", subtitle: "Safety checklist", icon: "shield", color: "amber", items: ["Confirm the product and intended use with a trusted adviser.", "Read and follow the locally applicable label.", "Avoid guessing application rates or mixing products."] }
    ],
    schemes: [
      { title: "Check the source", subtitle: "Verification checklist", icon: "landmark", color: "green", items: ["Look for an official government department website.", "Confirm the information is current for your location.", "Do not rely on forwarded messages or unofficial posts."] },
      { title: "Confirm eligibility", subtitle: "Before applying", icon: "check", color: "blue", items: ["Read current eligibility rules from the official source.", "Ask the relevant local office if any requirement is unclear.", "Do not assume a program applies in every region."] },
      { title: "Prepare questions", subtitle: "Local office visit", icon: "message", color: "purple", items: ["Ask which documents are officially required.", "Confirm the application method and current dates.", "Request a written or official source for key details."] },
      { title: "Avoid payment scams", subtitle: "Safety reminder", icon: "shield", color: "amber", items: ["Verify any payment request directly with the official office.", "Never share passwords or one-time codes with callers.", "Report suspicious messages through official channels."] }
    ],
    response: {
      en: {
        opening: "Thanks for sharing your question. This is a sample response from the frontend demonstration—not an AI-generated diagnosis or expert recommendation.",
        crop: "For a crop concern, note which plant parts are affected, when it began, how it has changed, and recent field conditions. Clear photos and these notes can help a qualified local crop adviser assess the issue.",
        pest: "For an unfamiliar pest, document where and when you saw it, visible signs, and whether it is spreading. Avoid applying a treatment until identification and locally appropriate advice are confirmed.",
        fertilizer: "Fertilizer needs vary with the crop, soil, and local conditions. A soil test and advice from a qualified local agricultural professional are a safer starting point than a generic rate.",
        scheme: "Program details can depend on your location and change over time. Check the relevant official government department or local agriculture office to verify current availability, eligibility, and application steps.",
        general: "Could you share a little more context, such as the crop, its growth stage, your general region, and what you have observed? This demonstration cannot verify a diagnosis, but those details are useful when speaking with a local agricultural professional.",
        note: "Sample guidance · Verify locally"
      },
      hi: {
        opening: "अपना सवाल साझा करने के लिए धन्यवाद। यह केवल फ्रंटएंड डेमो का नमूना जवाब है—यह एआई निदान या विशेषज्ञ की सलाह नहीं है।",
        crop: "फसल की समस्या के लिए लिखें कि पौधे के कौन-से हिस्से प्रभावित हैं, यह कब शुरू हुई, इसमें क्या बदलाव आया और खेत की हाल की परिस्थितियाँ क्या थीं। स्पष्ट तस्वीरें और ये नोट किसी स्थानीय कृषि विशेषज्ञ के लिए उपयोगी हो सकते हैं।",
        pest: "अज्ञात कीट के बारे में यह दर्ज करें कि वह कहाँ और कब दिखा, क्या संकेत मिले और क्या समस्या फैल रही है। पहचान और स्थानीय सलाह की पुष्टि से पहले कोई उपचार न करें।",
        fertilizer: "उर्वरक की ज़रूरत फसल, मिट्टी और स्थानीय परिस्थितियों पर निर्भर करती है। किसी सामान्य मात्रा के बजाय मिट्टी की जाँच और योग्य स्थानीय कृषि विशेषज्ञ की सलाह से शुरुआत करना बेहतर है।",
        scheme: "योजना की जानकारी स्थान के अनुसार अलग हो सकती है और समय के साथ बदलती है। उपलब्धता, पात्रता और आवेदन की प्रक्रिया की पुष्टि आधिकारिक सरकारी विभाग या स्थानीय कृषि कार्यालय से करें।",
        general: "क्या आप फसल, उसकी बढ़ने की अवस्था, अपने सामान्य क्षेत्र और देखी गई समस्या के बारे में कुछ और बता सकते हैं? यह डेमो समस्या की पुष्टि नहीं कर सकता, लेकिन ये जानकारी किसी स्थानीय कृषि विशेषज्ञ से बात करते समय मददगार होती है।",
        note: "नमूना जानकारी · स्थानीय पुष्टि करें"
      },
      kn: {
        opening: "ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಹಂಚಿಕೊಂಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ಇದು ಫ್ರಂಟ್‌ಎಂಡ್ ಡೆಮೊದ ಮಾದರಿ ಉತ್ತರ ಮಾತ್ರ—AI ರೋಗನಿರ್ಣಯ ಅಥವಾ ತಜ್ಞರ ಸಲಹೆಯಲ್ಲ.",
        crop: "ಬೆಳೆ ಸಮಸ್ಯೆಯಿದ್ದರೆ ಯಾವ ಭಾಗಗಳು ಬಾಧಿತವಾಗಿವೆ, ಅದು ಯಾವಾಗ ಆರಂಭವಾಯಿತು, ಹೇಗೆ ಬದಲಾಗಿದೆ ಮತ್ತು ಇತ್ತೀಚಿನ ಹೊಲದ ಪರಿಸ್ಥಿತಿಗಳನ್ನು ದಾಖಲಿಸಿ. ಸ್ಪಷ್ಟ ಚಿತ್ರಗಳು ಮತ್ತು ಈ ಟಿಪ್ಪಣಿಗಳು ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರಿಗೆ ಸಹಾಯವಾಗಬಹುದು.",
        pest: "ಗುರುತಿಲ್ಲದ ಕೀಟ ಕಂಡರೆ ಅದು ಎಲ್ಲಿ ಮತ್ತು ಯಾವಾಗ ಕಂಡಿತು, ಯಾವ ಗುರುತುಗಳಿವೆ ಮತ್ತು ಅದು ಹರಡುತ್ತಿದೆಯೇ ಎಂಬುದನ್ನು ದಾಖಲಿಸಿ. ಗುರುತು ಮತ್ತು ಸ್ಥಳೀಯ ಸಲಹೆ ಖಚಿತಪಡಿಸುವ ಮೊದಲು ಯಾವುದೇ ಕ್ರಮ ಕೈಗೊಳ್ಳಬೇಡಿ.",
        fertilizer: "ಗೊಬ್ಬರದ ಅಗತ್ಯವು ಬೆಳೆ, ಮಣ್ಣು ಮತ್ತು ಸ್ಥಳೀಯ ಪರಿಸ್ಥಿತಿಗಳ ಮೇಲೆ ಅವಲಂಬಿತವಾಗಿದೆ. ಸಾಮಾನ್ಯ ಪ್ರಮಾಣದ ಬದಲು ಮಣ್ಣಿನ ಪರೀಕ್ಷೆ ಮತ್ತು ಅರ್ಹ ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರ ಸಲಹೆಯಿಂದ ಪ್ರಾರಂಭಿಸಿ.",
        scheme: "ಯೋಜನೆಯ ವಿವರಗಳು ಪ್ರದೇಶಾನುಸಾರ ಬದಲಾಗಬಹುದು ಮತ್ತು ಕಾಲಕ್ರಮೇಣ ಬದಲಾಗುತ್ತವೆ. ಪ್ರಸ್ತುತ ಲಭ್ಯತೆ, ಅರ್ಹತೆ ಮತ್ತು ಅರ್ಜಿ ಪ್ರಕ್ರಿಯೆಯನ್ನು ಅಧಿಕೃತ ಸರ್ಕಾರಿ ಇಲಾಖೆ ಅಥವಾ ಸ್ಥಳೀಯ ಕೃಷಿ ಕಚೇರಿಯಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.",
        general: "ಬೆಳೆ, ಅದರ ಬೆಳವಣಿಗೆಯ ಹಂತ, ನಿಮ್ಮ ಸಾಮಾನ್ಯ ಪ್ರದೇಶ ಮತ್ತು ನೀವು ಗಮನಿಸಿದ ವಿಷಯದ ಬಗ್ಗೆ ಇನ್ನಷ್ಟು ತಿಳಿಸಬಹುದೇ? ಈ ಡೆಮೊ ರೋಗನಿರ್ಣಯ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ; ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರೊಂದಿಗೆ ಮಾತನಾಡುವಾಗ ಈ ವಿವರಗಳು ಉಪಯುಕ್ತ.",
        note: "ಮಾದರಿ ಮಾಹಿತಿ · ಸ್ಥಳೀಯವಾಗಿ ಪರಿಶೀಲಿಸಿ"
      }
    }
  };
})();
