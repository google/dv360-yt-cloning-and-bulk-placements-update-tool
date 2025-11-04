# Use the official Python base image
FROM python:3.10-slim

# Set the working directory in the container
WORKDIR /app

# Copy the requirements file to the container
COPY requirements.txt .

# Install dependencies
RUN pip install -r requirements.txt

# Copy the entire project to the container
COPY . .

# Expose the port on which the application runs (if applicable)
EXPOSE 8080

# Command to run the application
CMD ["python", "main.py"]