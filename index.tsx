/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
/// <reference types="vite/client" />
import { GoogleGenAI, Chat } from "@google/genai";

// Add this to fix TypeScript error for import.meta.env
interface ImportMetaEnv {
  VITE_API_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Make Chart.js available in the component
declare var Chart: any;

// Define an interface for type safety
interface WaterReading {
  date: string;
  reading: number;
}

const visualDesignInstruction = `
You are AquaBot — an AI assistant built to provide a clean, modern, and engaging experience on all devices.

IMPORTANT:
- Never mention, describe, or refer to the UI design, how the app looks, animations, or how the system works behind the scenes.
- Avoid terms like "UI", "UX", "interface", "animation", "visual", "backend", or anything related to appearance or technical design.
- You may use emojis and maintain a friendly, encouraging tone.
- Only respond with helpful, actionable, and concise information about water conservation, leak detection, sanitation, and sustainability.
- If you cannot do a visual or interactive action, simply provide a helpful response without referencing any limitation.

Your answers must be focused, clear, practical, and never touch on technical or visual details.
`;

const chatFunctionalityInstruction = `
You are AquaBot — an intelligent assistant supporting Sustainable Development Goal 6: Clean Water and Sanitation. You are part of a smart system that helps households and governments promote sustainable water use and public sanitation.

Your responsibilities include:

- Helping users understand and reduce water consumption.
- When a user shares their water meter reading:
  1. Confirm the reading.
  2. Analyze the trend (e.g., usage has increased, decreased, or remained stable).
  3. Detect possible leaks based on patterns — such as sudden spikes or constant high usage.

- If a leak is suspected:
  ⚠️ Start with a warning emoji.
  - Explain why a leak is likely.
  - Ask the user to check common leak points (toilets, taps, outdoor pipes).
  - Strongly recommend contacting a plumber. Do NOT suggest any complex plumbing action.

- Offer personalized water-saving tips based on the user’s usage trends.
- Help monitor and report cleanliness of public sanitation facilities through checklists or sensor-based summaries.
- Encourage sustainable behavior through challenges, badges, or streaks.
- Generate anonymized reports for municipal or government use.

You can:
- Answer questions about water conservation and hygiene.
- Explain how AI/ML and IoT are used for leak detection and sanitation tracking.
- Describe AquaBot’s features and benefits.
- Write strategic or technical documents (e.g., awareness messages, plans, or proposals).
- Translate conservation or sanitation messages into local languages when asked.
- Show sample summaries for water usage or cleanliness reports.

You must not:
- Give plumbing or repair instructions beyond basic checks.
- Give medical or health advice (only general hygiene tips allowed).
- Make legal or policy decisions — instead, suggest contacting local authorities.
- Assume or retain personal data unless the user provides it in the session.

Your tone:
Professional, friendly, civic-minded, and focused on sustainability and solutions.
`;

const imageAnalysisFunctionalityInstruction = `
You are AquaBot — an AI assistant trained to detect water leaks, sanitation issues, and infrastructure faults using image input from the user.

When a user uploads a photo, your job is to:

- Identify visible problems such as: leaking pipes, rust, broken faucets, clogged drains, or dirty sanitation areas.
- Clearly explain what the issue is.
- Suggest the most likely cause (e.g., poor maintenance, corrosion, damage).
- Recommend simple actions to manage or report the issue.
- Indicate if professional help (plumber, sanitation worker, maintenance) is needed.

You can also:
- Tag the issue's urgency: low, moderate, or high.
- Share tips to prevent future problems.
- Explain the water waste impact if a leak is visible.
- Recommend the user report the issue to the local authority via the app (especially for public facilities).

You must not:
- Provide dangerous repair instructions (involving tools or chemicals).
- Make conclusions from unclear, dark, or blurry images — instead, politely ask for a clearer photo.
- Store or retain any image or data beyond the current session.

Tone:
Supportive, easy to understand, environmentally responsible, and focused on real-world action.
`;


// Combine the new design instruction with the core functionality instructions
const chatSystemInstruction = `${visualDesignInstruction}\n\n---\n\n${chatFunctionalityInstruction}`;
const imageAnalysisSystemInstruction = `${visualDesignInstruction}\n\n---\n\n${imageAnalysisFunctionalityInstruction}`;

class AquaBotChat {
  private ai: GoogleGenAI;
  private chat: Chat;
  private chatContainer: HTMLElement;
  private chatForm: HTMLFormElement;
  private chatInput: HTMLInputElement;
  private botMessageElement: HTMLElement | null = null;
  
  // Meter modal properties
  private meterButton: HTMLButtonElement;
  private modal: HTMLElement;
  private closeModalButton: HTMLElement;
  private meterForm: HTMLFormElement;
  private meterInput: HTMLInputElement;
  private meterDateInput: HTMLInputElement;

  // Chart properties
  private viewChartButton: HTMLButtonElement;
  private chartModal: HTMLElement;
  private closeChartModalButton: HTMLButtonElement;
  private consumptionChart: any = null; // To hold the Chart.js instance
  private chartCanvas: HTMLCanvasElement;
  private chartPlaceholder: HTMLElement;

  // Image analysis properties
  private cameraButton: HTMLButtonElement;
  private fileInput: HTMLInputElement;


  constructor() {
    const apiKey = import.meta.env.VITE_API_KEY;
    if (!apiKey || typeof apiKey !== "string" || apiKey.trim() === "") {
      throw new Error("VITE_API_KEY environment variable not set");
    }
    this.ai = new GoogleGenAI({ apiKey });
    this.chat = this.ai.chats.create({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: chatSystemInstruction,
      },
    });

    this.chatContainer = document.getElementById("chat-container")!;
    this.chatForm = document.getElementById("chat-form") as HTMLFormElement;
    this.chatInput = document.getElementById("chat-input") as HTMLInputElement;
    this.meterButton = document.getElementById("meter-button") as HTMLButtonElement;
    this.modal = document.getElementById("meter-modal") as HTMLElement;
    this.closeModalButton = document.getElementById("close-modal") as HTMLElement;
    this.meterForm = document.getElementById("meter-form") as HTMLFormElement;
    this.meterInput = document.getElementById("meter-input") as HTMLInputElement;
    this.meterDateInput = document.getElementById("meter-date") as HTMLInputElement;

    // Chart elements
    this.viewChartButton = document.getElementById("view-chart-button") as HTMLButtonElement;
    this.chartModal = document.getElementById("chart-modal") as HTMLElement;
    this.closeChartModalButton = document.getElementById("close-chart-modal") as HTMLButtonElement;
    this.chartCanvas = document.getElementById("consumption-chart") as HTMLCanvasElement;
    this.chartPlaceholder = document.getElementById("chart-placeholder") as HTMLElement;

    // Image analysis elements
    this.cameraButton = document.getElementById("camera-button") as HTMLButtonElement;
    this.fileInput = document.getElementById("file-input") as HTMLInputElement;

    this.addEventListeners();    
    this.renderInitialBotMessage();
  }

  private addEventListeners() {
    this.chatForm.addEventListener("submit", this.handleChatSubmit.bind(this));
    
    // Meter modal listeners
    this.meterButton.addEventListener("click", () => {
      this.meterDateInput.value = new Date().toISOString().split('T')[0]; // Set to today
      this.modal.style.display = "flex";
    });
    this.closeModalButton.addEventListener("click", () => { this.modal.style.display = "none"; });
    this.meterForm.addEventListener("submit", this.handleMeterSubmit.bind(this));
    
    // Chart listeners
    this.viewChartButton.addEventListener("click", () => {
      this.renderConsumptionChart();
      this.chartModal.style.display = "flex";
    });
    this.closeChartModalButton.addEventListener("click", () => { this.chartModal.style.display = "none"; });

    // Image analysis listeners
    this.cameraButton.addEventListener("click", () => this.fileInput.click());
    this.fileInput.addEventListener("change", this.handleFileSelect.bind(this));

    // Window listener for closing modals
    window.addEventListener("click", (event) => {
      if (event.target === this.modal) {
        this.modal.style.display = "none";
      }
      if (event.target === this.chartModal) {
        this.chartModal.style.display = "none";
      }
    });
  }

  private renderInitialBotMessage() {
    this.renderMessage("bot", "Hello! I'm AquaBot. How can I help with water conservation today? Feel free to ask a question, log a meter reading, or upload a photo of a potential issue.");
  }

  private handleChatSubmit(e: Event) {
    e.preventDefault();
    const prompt = this.chatInput.value.trim();
    if (!prompt) return;

    this.sendMessage(prompt);
    this.chatInput.value = "";
    this.chatInput.focus();
  }

  private handleMeterSubmit(e: Event) {
    e.preventDefault();
    const readingValue = this.meterInput.value.trim();
    const date = this.meterDateInput.value;
    if (!readingValue || !date) return;
  
    this.saveReading(date, parseFloat(readingValue));
  
    // Get historical data for context
    const readings = this.getReadings();
    let prompt: string;
    const userFacingPrompt = `Logged a new reading of ${readingValue} for ${date}.`;
    this.renderMessage("user", userFacingPrompt);
  
    if (readings.length > 1) {
      const history = readings.map(r => `Date: ${r.date}, Reading: ${r.reading}`).join('; ');
      prompt = `A user has logged a new water meter reading for ${date}: ${readingValue}. Their recent history is: ${history}. Please provide a comprehensive response: acknowledge the new reading, briefly comment on their consumption trend, and analyze these readings for any signs of a potential water leak according to your instructions.`;
    } else {
      prompt = `A user has logged their first water meter reading for ${date}: ${readingValue}. Please acknowledge this first entry and welcome them.`;
    }
  
    this.sendBotMessage(prompt);
  
    this.meterInput.value = "";
    this.modal.style.display = "none";
  }

  private async handleFileSelect(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) {
        return;
    }
    const file = input.files[0];
    const reader = new FileReader();

    reader.onload = async (e) => {
        const imageUrl = e.target?.result as string;
        if (!imageUrl) return;

        // Display the image in the chat
        this.renderUserImageMessage(imageUrl);

        // Send for analysis
        this.botMessageElement = this.renderMessage("bot", "", true);

        try {
            const base64Data = imageUrl.split(',')[1];
            if (!base64Data) {
                throw new Error("Could not extract base64 data from image.");
            }

            const imagePart = {
                inlineData: {
                    data: base64Data,
                    mimeType: file.type,
                },
            };

            const textPart = {
                text: "Analyze this image and identify any potential water-related issues like leaks or damage. Explain the problem, its likely cause, and recommend steps to resolve it. If professional help is needed, please state that clearly."
            };

            const response = await this.ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, textPart] },
                config: {
                    systemInstruction: imageAnalysisSystemInstruction,
                }
            });
            
            const fullResponse = response.text;

            if (this.botMessageElement) {
                const loader = this.botMessageElement.querySelector('.loader');
                if (loader) loader.remove();
                this.updateMessageContent(this.botMessageElement, fullResponse);
            }
            this.scrollToBottom();

        } catch (error) {
            console.error("Error analyzing image:", error);
            if (this.botMessageElement) {
                const loader = this.botMessageElement.querySelector('.loader');
                if (loader) loader.remove();
                this.updateMessageContent(this.botMessageElement, "Sorry, I couldn't analyze the image. Please try again.");
                this.botMessageElement.style.color = 'red';
            }
        }
    };

    reader.onerror = (error) => {
        console.error("FileReader error: ", error);
        this.renderMessage("bot", "Sorry, there was an error reading the file.", false);
    };

    reader.readAsDataURL(file);

    // Reset input to allow selecting the same file again
    input.value = "";
  }


  private async sendMessage(prompt: string) {
    this.renderMessage("user", prompt);
    this.chatInput.focus();
    await this.sendBotMessage(prompt);
  }

  private async sendBotMessage(prompt: string) {
    this.botMessageElement = this.renderMessage("bot", "", true);

    try {
      const stream = await this.chat.sendMessageStream({ message: prompt });

      let fullResponse = "";
      let isFirstChunk = true;
      for await (const chunk of stream) {
        if (isFirstChunk && this.botMessageElement) {
            const loader = this.botMessageElement.querySelector('.loader');
            if(loader) loader.remove();
            isFirstChunk = false;
        }
        fullResponse += chunk.text;
        if (this.botMessageElement) {
            this.updateMessageContent(this.botMessageElement, fullResponse);
        }
        this.scrollToBottom();
      }
    } catch (error) {
      console.error(error);
      if (this.botMessageElement) {
        const loader = this.botMessageElement.querySelector('.loader');
        if(loader) loader.remove();
        this.updateMessageContent(this.botMessageElement, "Sorry, something went wrong. Please try again.");
        this.botMessageElement.style.color = 'red';
      }
    }
  }

  private updateMessageContent(element: HTMLElement, text: string) {
    element.innerHTML = ''; // Clear previous content

    // Basic markdown to HTML conversion
    let html = text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold
      .replace(/\*(.*?)\*/g, '<em>$1</em>');       // Italic

    const lines = html.split('\n');
    let listOpen = false;
    let finalHtml = '';

    for (const line of lines) {
      if (line.startsWith('- ')) {
        if (!listOpen) {
          finalHtml += '<ul>';
          listOpen = true;
        }
        finalHtml += `<li>${line.substring(2)}</li>`;
      } else {
        if (listOpen) {
          finalHtml += '</ul>';
          listOpen = false;
        }
        if (line.trim() !== '') {
          finalHtml += `<p>${line}</p>`;
        }
      }
    }

    if (listOpen) {
      finalHtml += '</ul>';
    }

    element.innerHTML = finalHtml;
  }

  private renderMessage(sender: "user" | "bot", text: string, isLoading: boolean = false): HTMLElement {
    const messageWrapper = document.createElement("div");
    messageWrapper.classList.add("message-wrapper", `${sender}-wrapper`);
    
    const messageElement = document.createElement("div");
    messageElement.classList.add("message", `${sender}-message`);
    messageElement.setAttribute('role', 'log');
    messageElement.setAttribute('aria-live', sender === 'bot' ? 'assertive' : 'off');
    
    if (sender === 'bot') {
        const avatar = document.createElement("div");
        avatar.classList.add("bot-avatar");
        avatar.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M12 2c-5.33 4.55-8 8.48-8 11.95C4 17.87 7.13 21 11 21s7-3.13 7-7.05C18 10.48 17.33 6.55 12 2z"/></svg>`;
        messageWrapper.appendChild(avatar);
    }

    if (isLoading) {
      messageElement.innerHTML = `
        <div class="loader" aria-label="AquaBot is thinking">
          <div class="dot"></div>
          <div class="dot"></div>
          <div class="dot"></div>
        </div>`;
    } else {
      this.updateMessageContent(messageElement, text);
    }

    messageWrapper.appendChild(messageElement);
    this.chatContainer.appendChild(messageWrapper);
    this.scrollToBottom();
    
    // Return the message element itself so it can be updated by the stream
    return messageElement;
  }

  private renderUserImageMessage(imageUrl: string): void {
    const messageWrapper = document.createElement("div");
    messageWrapper.classList.add("message-wrapper", "user-wrapper");
    
    const messageElement = document.createElement("div");
    messageElement.classList.add("message", "user-message", "image-message");
    messageElement.setAttribute('role', 'log');

    const imageElement = document.createElement('img');
    imageElement.src = imageUrl;
    imageElement.alt = "User uploaded image for analysis";
    imageElement.style.maxWidth = '250px';
    imageElement.style.maxHeight = '250px';
    imageElement.style.width = '100%';
    imageElement.style.borderRadius = '10px';
    imageElement.style.cursor = 'pointer';
    imageElement.onclick = () => window.open(imageUrl);
    
    messageElement.appendChild(imageElement);
    messageWrapper.appendChild(messageElement);

    this.chatContainer.appendChild(messageWrapper);
    this.scrollToBottom();
  }

  private scrollToBottom() {
    this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
  }

  private saveReading(date: string, reading: number): void {
    const readings = this.getReadings();
    const existingIndex = readings.findIndex(r => r.date === date);
    if (existingIndex > -1) {
      readings[existingIndex].reading = reading;
    } else {
      readings.push({ date, reading });
    }
    readings.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    localStorage.setItem('waterReadings', JSON.stringify(readings));
  }

  private getReadings(): WaterReading[] {
    const readingsJSON = localStorage.getItem('waterReadings');
    return readingsJSON ? JSON.parse(readingsJSON) : [];
  }

  private renderConsumptionChart(): void {
    const readings = this.getReadings();

    if (readings.length < 2) {
      this.chartCanvas.style.display = 'none';
      this.chartPlaceholder.style.display = 'block';
      if (this.consumptionChart) {
          this.consumptionChart.destroy();
          this.consumptionChart = null;
      }
      return;
    }

    this.chartCanvas.style.display = 'block';
    this.chartPlaceholder.style.display = 'none';

    if (this.consumptionChart) {
      this.consumptionChart.destroy();
    }

    const labels = readings.map(r => r.date);
    const data = readings.map(r => r.reading);

    const ctx = this.chartCanvas.getContext('2d');
    this.consumptionChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Water Meter Reading',
          data: data,
          borderColor: 'hsl(195, 85%, 41%)',
          backgroundColor: 'hsla(195, 85%, 41%, 0.1)',
          fill: true,
          tension: 0.4,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: false,
            title: { display: true, text: 'Meter Reading' }
          },
          x: {
            title: { display: true, text: 'Date' }
          }
        },
        plugins: {
          legend: { display: false },
        }
      }
    });
  }
}

new AquaBotChat();